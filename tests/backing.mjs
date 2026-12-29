import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch(
    engine === chromium ? { channel: "chrome" } : {},
  );
  try {
    const p = await browser.newPage({
      isMobile: true,
      hasTouch: true,
      viewport: { width: 320, height: 568 },
    });
    p.setDefaultTimeout(5500);
    await p.addInitScript(() => {
      Object.defineProperty(navigator, "mediaDevices", { value: undefined });
      window.hits = [];
      const proto = AudioBufferSourceNode.prototype,
        start = proto.start;
      proto.start = function (...args) {
        if (args.length === 3) window.hits.push(args);
        return start.apply(this, args);
      };
    });
    let requests = 0;
    await p.route("https://**/*", (r) => {
      requests++;
      return r.fulfill({ contentType: "text/html", body: "<p>Mock video</p>" });
    });
    await p.goto(
      new URL("/app", process.env.URL || "http://localhost:3000").href,
    );
    const tap = (s) => p.locator(s).first().tap();
    const open = () => p.locator(".tools button").last().tap();
    await open();
    for (const [width, height] of [
      [320, 568],
      [568, 320],
      [390, 844],
      [844, 390],
    ]) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(180);
      if (process.env.TRACE && engine === chromium)
        await p.screenshot({ path: "/tmp/pj-b" + width + ".png" });
      assert.ok(
        (await p.locator("[aria-label=Volume]").boundingBox()).height >= 48,
      );
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    await tap(".back-play");
    await p.waitForFunction(() => window.hits.length > 10);
    const hits = await p.evaluate(() => window.hits);
    assert.ok(hits.some((h) => h[1] >= 18));
    await p.locator("[aria-label=BPM]").evaluate((e) => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      ).set.call(e, "120");
      e.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await p.waitForTimeout(320);
    await p.evaluate(() => (window.hits = []));
    await p.waitForTimeout(1300);
    const times = await p.evaluate(() =>
      window.hits.filter((h) => h[1] < 3).map((h) => h[0]),
    );
    assert.ok(times.length >= 9 && Math.abs(times[8] - times[0] - 1) < 0.012);
    for (const button of await p.locator(".tracks button").all())
      await button.tap();
    await p.evaluate(() => (window.hits = []));
    await p.waitForTimeout(450);
    assert.equal(await p.evaluate(() => window.hits.length), 0);
    await tap(".tracks button");
    await p.waitForTimeout(480);
    assert.ok(
      await p.evaluate(
        () => window.hits.length >= 2 && window.hits.every((h) => h[1] < 3),
      ),
    );
    await tap(".base-tabs button:last-child");
    assert.equal(await p.locator(".videos>a").count(), 10);
    await tap(".videos summary");
    await p.fill("[name=url]", "https://youtu.be/abcdefghijk");
    await p.check(".videos input[type=checkbox]");
    await tap(".videos form button");
    await p.locator("article").first().waitFor();
    assert.ok(await p.locator(".videos article a").isVisible());
    await p.frameLocator("iframe").getByText("Mock video").waitFor();
    assert.equal(requests, 1);
    assert.equal(
      await p.locator("iframe").getAttribute("src"),
      "https://www.youtube-nocookie.com/embed/abcdefghijk?autoplay=0&playsinline=1",
    );
    await p.check(".yt-session input");
    await tap(".videos article button");
    await p.frameLocator("iframe").getByText("Mock video").waitFor();
    assert.equal(
      await p.locator("iframe").getAttribute("src"),
      "https://www.youtube.com/embed/abcdefghijk?autoplay=0&playsinline=1",
    );
    assert.ok(await p.locator(".videos article a").isVisible());
    await tap(".base-tabs button");
    assert.equal(await p.locator("iframe").count(), 0);
    await p.reload();
    await open();
    await p.getByText("120", { exact: false }).first().waitFor();
    assert.equal(
      await p.locator(".tracks button[aria-pressed=true]").count(),
      1,
    );
    await tap(".base-tabs button:last-child");
    await p.locator(".videos article").waitFor();
    await tap(".videos article button:last-child");
    await p.locator(".videos article").waitFor({ state: "detached" });
    console.log(engine.name(), times, "OK");
  } finally {
    await browser.close();
  }
}
