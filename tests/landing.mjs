import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
for (const engine of [chromium, webkit]) {
  const b = await engine.launchPersistentContext("", {
    ...(engine === chromium ? { channel: "chrome" } : {}),
    viewport: { width: 320, height: 568 },
    hasTouch: true,
    isMobile: true,
  });
  try {
    const p = await b.newPage();
    p.setDefaultTimeout(7500);
    await p.addInitScript(() =>
      Object.defineProperty(navigator, "mediaDevices", { value: undefined }),
    );
    const origin = process.env.URL || "http://localhost:3100";
    await p.goto(origin);
    await p.locator(".device").waitFor();
    const manifest = await (
      await p.request.get(new URL("/manifest.webmanifest", origin).href)
    ).json();
    assert.equal(manifest.start_url, "/app");
    assert.ok(manifest.icons.some((i) => i.purpose === "maskable"));
    assert.equal(
      await p.locator('meta[property="og:image"]').getAttribute("content"),
      "https://music.pisati.dev/share.png",
    );
    assert.equal(
      await p.locator('link[rel="apple-touch-startup-image"]').count(),
      30,
    );
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [844, 390],
      [1366, 820],
    ]) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(150);
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      if (process.env.TRACE && engine === chromium)
        await p.screenshot({
          path: "/tmp/pj-home" + width + ".png",
          fullPage: true,
        });
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await p.locator("#story img").scrollIntoViewIfNeeded();
    await p.waitForFunction(
      () => document.querySelector("#story img").naturalWidth > 0,
    );
    for (let i = 0; i < 5; i++) {
      await p.locator(".preview button").nth(i).tap();
      await p.locator(".device").evaluate((i) => i.decode());
      assert.equal(
        await p.locator(".device").getAttribute("src"),
        "/pt" + i + ".webp",
      );
    }
    await p.locator(".topline button").tap();
    await p.getByText("In tune?", { exact: false }).first().waitFor();
    await p.locator(".actions a:last-child").tap();
    await p.waitForURL(/#install$/);
    if (engine === chromium && !origin.includes("3000")) {
      await p.waitForFunction(() => navigator.serviceWorker.controller);
      const session = await p.context().newCDPSession(p);
      const report = await session.send("Page.getInstallabilityErrors");
      console.log("Installability", report);
      assert.deepEqual(report.installabilityErrors, []);
      await p.context().setOffline(true);
    }
    await p.locator("#story a").tap();
    await p.locator(".tools").waitFor();
    assert.equal(await p.locator(".tools button").count(), 5);
    await p.getByText("Tuner", { exact: true }).first().waitFor();
    console.log(engine.name(), p.url());
  } finally {
    await b.close();
  }
}
