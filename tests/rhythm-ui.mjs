import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
for (const engine of [chromium, webkit]) {
  const b = await engine.launch(
    engine === chromium ? { channel: "chrome" } : {},
  );
  try {
    const p = await b.newPage({ isMobile: true, hasTouch: true });
    p.setDefaultTimeout(4000);
    await p.addInitScript(() => {
      if (!localStorage.getItem("pocketjam.language"))
        localStorage.setItem("pocketjam.language", "pt");
    });
    await p.goto(
      new URL("/app", process.env.URL || "http://localhost:3000").href,
    );
    await p.locator(".tools button").nth(1).tap();
    for (const lang of ["pt", "en"]) {
      if (lang === "en") {
        await p.locator("header button").last().tap();
        await p.getByRole("button", { name: "English", exact: true }).tap();
        await p.getByRole("button", { name: "Light", exact: true }).tap();
        await p.locator(".settings button").first().tap();
      }
      await p.locator(".summary button").tap();
      for (const [width, height] of [
        [284, 503],
        [320, 568],
        [390, 844],
        [568, 320],
        [667, 375],
        [844, 390],
      ]) {
        await p.setViewportSize({ width, height });
        await p.waitForTimeout(100);
        if (process.env.TRACE && engine === chromium)
          await p.screenshot({ path: "/tmp/pj-modal" + lang + width + ".png" });
        assert.ok(
          await p.locator(".rhythm-dialog").evaluate((el) => {
            const rect = el.getBoundingClientRect();
            return (
              rect.bottom <= innerHeight &&
              rect.right <= innerWidth &&
              [...el.querySelectorAll(".choices button")].every(
                (b) =>
                  b.scrollWidth <= b.clientWidth + 1 &&
                  b.scrollHeight <= b.clientHeight + 1 &&
                  b.clientWidth >= 44 &&
                  b.clientHeight >= 44,
              )
            );
          }),
        );
      }
      await p.locator(".accent-editor button").first().tap();
      await p.locator(".actions button").last().tap();
    }
    console.log(engine.name(), "Ritmo OK");
  } finally {
    await b.close();
  }
}
