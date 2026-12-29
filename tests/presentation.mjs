import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch(
    engine === chromium ? { channel: "chrome" } : {},
  );
  try {
    const page = await browser.newPage({
      locale: "pt-BR",
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      reducedMotion: "no-preference",
    });
    page.setDefaultTimeout(6500);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => {
      window.micCalls = 0;
      Object.defineProperty(navigator, "mediaDevices", {
        value: {
          getUserMedia: () => {
            window.micCalls++;
            throw Error("unexpected audio");
          },
        },
      });
    });
    await page.goto(process.env.URL || "http://localhost:3000");
    const find = (s) => page.locator(s);
    await find(".device").evaluate((i) => i.decode());
    await find(".demo-control").waitFor();
    const reading = () => find(".demo-data").textContent();
    const path = () => find(".tuning-demo path").getAttribute("d");
    const shot = async (locator, name) => {
      if (process.env.TRACE && engine === chromium)
        await find(locator).screenshot({ path: "/tmp/pj-" + name + ".png" });
    };
    const waves = () =>
      page
        .locator(".wave-layer")
        .evaluateAll((paths) =>
          paths.map((p) => getComputedStyle(p).transform),
        );
    const initialWaves = await waves();
    assert.equal(initialWaves.length, 6);
    const start = await reading(),
      before = await path();
    await shot(".phone", "phoneA");
    await page.waitForTimeout(1810);
    await shot(".phone", "phoneB");
    assert.ok((await waves()).every((m, i) => m !== initialWaves[i]));
    assert.notEqual(start, await reading());
    assert.notEqual(before, await path());
    await find(".demo-control").tap();
    await page.waitForTimeout(110);
    const pausedWaves = await waves();
    const stopped = await path();
    await page.waitForTimeout(350);
    assert.deepEqual(await waves(), pausedWaves);
    assert.equal(stopped, await path());
    await find(".demo-control").tap();
    await page.waitForTimeout(230);
    assert.notEqual(stopped, await path());
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await page.waitForSelector(".tuning-demo[data-running]", {
      state: "detached",
    });
    await page.evaluate(() =>
      Promise.all(document.getAnimations().map((a) => a.ready)),
    );
    const idle = await waves();
    const hiddenPath = await path();
    await page.waitForTimeout(200);
    assert.deepEqual(await waves(), idle);
    assert.equal(hiddenPath, await path());
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForSelector(".tuning-demo[data-running]");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await find(".demo-control").waitFor({ state: "detached" });
    assert.ok((await waves()).every((m) => m === "none"));
    const stamp = await find(".confirmation circle").boundingBox();
    assert.ok(stamp && stamp.width > 6 && stamp.width < 28);
    const still = await path();
    await page.waitForTimeout(220);
    assert.equal(still, await path());
    await page.emulateMedia({ reducedMotion: "no-preference" });
    assert.deepEqual(await find(".lang-pair button").allTextContents(), [
      "EN",
      "PT",
    ]);
    for (const lang of ["en", "pt"]) {
      await find(".lang-pair button")
        .nth(lang === "en" ? 0 : 1)
        .tap();
      await page.waitForTimeout(160);
      assert.deepEqual(
        await find(".author-links a").allTextContents(),
        lang === "en"
          ? ["Open app", "Portfolio", "GitHub"]
          : ["Abrir app", "Portfólio", "GitHub"],
      );
      assert.equal(await find(".platforms ol li").count(), 6);
      for (const [width, height] of [
        [320, 568],
        [390, 844],
        [568, 320],
        [768, 1024],
        [1024, 768],
        [1440, 940],
      ]) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(100);
        const metrics = await page.evaluate(() => {
          const links = [...document.querySelectorAll(".author-links a")];
          const box = document
            .querySelector(".author-links")
            .getBoundingClientRect();
          // The sticky glass pseudo-element intentionally spans the viewport.
          // Check the visible navigation controls independently of its bleed.
          const nav = document.querySelector(".topline");
          const bounds = nav.getBoundingClientRect();
          const controls = [...nav.children]
            .map((el) => el.getBoundingClientRect())
            .filter((r) => r.width);
          return [
            links.every(
              (a) =>
                a.scrollWidth <= a.clientWidth + 1 &&
                Math.abs(a.getBoundingClientRect().top - box.top) < 1 &&
                a.getBoundingClientRect().right <= box.right + 1,
            ),
            bounds.top === 0 &&
              controls.every(
                (r, i) =>
                  r.left >= (i ? controls[i - 1].right : bounds.left) - 1 &&
                  r.right <= bounds.right + 1 &&
                  r.bottom <= bounds.bottom + 1,
              ),
            [...document.querySelectorAll(".platforms article")].every(
              (el) => el.scrollWidth <= el.clientWidth + 1,
            ),
          ];
        });
        assert.ok(
          metrics.every(Boolean),
          lang + width + JSON.stringify(metrics),
        );
        if (width === 320 || width === 1440) {
          await shot(".topline", "top" + lang + width);
          await shot("#install", "install" + lang + width);
          await find("#story img").scrollIntoViewIfNeeded();
          await page.waitForFunction(
            () => document.querySelector("#story img")?.naturalWidth > 0,
          );
          await find("#story img").evaluate((i) => i.decode());
          await shot("#story", "story" + lang + width);
        }
      }
      const buttons = find("#faq button");
      assert.equal(await buttons.count(), 4);
      await buttons.first().focus();
      await page.keyboard.press("Enter");
      await page.waitForTimeout(350);
      assert.equal(await buttons.first().getAttribute("aria-expanded"), "true");
      await shot("#faq", "faq" + lang);
      await page.keyboard.press("ArrowDown");
      assert.equal(
        await buttons.nth(1).evaluate((b) => b === document.activeElement),
        true,
      );
      await page.keyboard.press("Space");
      await page.waitForTimeout(360);
      assert.equal(
        await buttons.first().getAttribute("aria-expanded"),
        "false",
      );
      assert.equal(await buttons.nth(1).getAttribute("aria-expanded"), "true");
      await page.keyboard.press("Enter");
    }
    assert.equal(await page.evaluate(() => window.micCalls), 0);
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      start,
      "motion, pause, reduced motion, keyboard, no mic, EN/PT layouts OK",
    );
  } finally {
    await browser.close();
  }
}
