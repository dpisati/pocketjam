import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
for (const engine of [chromium, webkit]) {
  const b = await engine.launchPersistentContext("", {
    ...(engine === chromium ? { channel: "chrome" } : {}),
    locale: "pt-BR",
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
    await p.locator(".lang-pair button[lang=en][aria-pressed=true]").waitFor();
    assert.equal(await p.locator("html").getAttribute("lang"), "en");
    assert.equal(
      await p.locator(".device").getAttribute("src"),
      "/en0.webp?v=31",
    );
    assert.equal(
      await p.evaluate(() => localStorage.getItem("pocketjam.language")),
      null,
    );
    await p.locator(".lang-pair button[lang=pt-BR]").tap();
    await p.reload();
    await p
      .locator(".lang-pair button[lang=pt-BR][aria-pressed=true]")
      .waitFor();
    const links = p.locator("#story .author-links a[target]");
    assert.deepEqual(await links.allTextContents(), ["Portfólio", "GitHub"]);
    assert.deepEqual(await links.evaluateAll((els) => els.map((a) => a.href)), [
      "https://www.pisati.dev/",
      "https://github.com/dpisati",
    ]);
    const manifest = await (
      await p.request.get(new URL("/manifest.webmanifest", origin).href)
    ).json();
    assert.equal(manifest.lang, "en");
    assert.equal(manifest.start_url, "/app");
    assert.ok(manifest.icons.some((i) => i.purpose === "maskable"));
    assert.equal(
      await p.locator('meta[property="og:image"]').getAttribute("content"),
      "https://music.pisati.dev/share.png?v=31",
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
    for (let i = 0; i < 4; i++) {
      await p.locator(".preview button").nth(i).tap();
      if (i) {
        await p
          .frameLocator(".live-screen")
          .locator(".tools button[aria-pressed=true]")
          .filter({ hasText: ["", "Metrônomo", "Acordes", "Bases"][i] })
          .waitFor();
        continue;
      }
      await p.locator(".device").evaluate((i) => i.decode());
      assert.ok(
        await p.locator(".device").evaluate((i) => {
          const r = i.getBoundingClientRect(),
            g = i.parentElement.getBoundingClientRect();
          return (
            Math.abs(r.height - (r.width * i.naturalHeight) / i.naturalWidth) <
              0.5 &&
            r.top >= g.top &&
            r.bottom <= g.bottom &&
            r.left >= g.left &&
            r.right <= g.right
          );
        }),
      );
      assert.equal(
        await p.locator(".device").getAttribute("src"),
        "/pt0.webp?v=31",
      );
    }
    await p.getByRole("button", { name: "English", exact: true }).tap();
    await p.reload();
    await p.locator(".lang-pair button[lang=en][aria-pressed=true]").waitFor();
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [1366, 820],
    ]) {
      await p.setViewportSize({ width, height });
      const [a, b] = await p
        .locator(".actions a")
        .evaluateAll((els) =>
          els.map((e) => e.getBoundingClientRect().toJSON()),
        );
      assert.ok(b.x - a.right >= 16 || b.y - a.bottom >= 16);
    }
    await p.setViewportSize({ width: 390, height: 844 });
    assert.deepEqual(await links.allTextContents(), ["Portfolio", "GitHub"]);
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
    await p.locator("#story a.launch").tap();
    await p.locator(".tools").waitFor();
    assert.equal(await p.locator(".tools button").count(), 4);
    await p.getByText("Tuner", { exact: true }).first().waitFor();
    await p.context().setOffline(false);
    await p.getByRole("button", { name: "Settings", exact: true }).tap();
    await p.getByRole("button", { name: "Português", exact: true }).tap();
    await p.goto(origin);
    await p
      .getByRole("button", { name: "Português (Brasil)", pressed: true })
      .waitFor();
    console.log(engine.name(), p.url());
  } finally {
    await b.close();
  }
}
