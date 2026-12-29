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
      viewport: { width: 390, height: 844 },
    });
    p.setDefaultTimeout(4000);
    await p.addInitScript(() =>
      Object.defineProperty(navigator, "mediaDevices", { value: undefined }),
    );
    await p.addInitScript(() => {
      if (!localStorage.getItem("pocketjam.language"))
        localStorage.setItem("pocketjam.language", "pt");
    });
    await p.goto(
      new URL("/app", process.env.URL || "http://localhost:3000").href,
    );
    const button = (name) => p.getByRole("button", { name, exact: true });
    for (const en of [false, true]) {
      if (en) {
        await button("Configurações").tap();
        await p.getByRole("button", { name: "English", exact: true }).tap();
        await p.getByRole("button", { name: "Light", exact: true }).tap();
        await button("Close").tap();
      }
      const picker = p.locator(".instrument-picker");
      const choose = async (name) => {
        await picker.tap();
        assert.equal(
          await p.locator("[role=menuitemradio][aria-checked=true]").count(),
          1,
        );
        await p.getByRole("menuitemradio", { name, exact: true }).tap();
      };
      for (const [width, height] of [
        [284, 540],
        [320, 568],
        [390, 844],
        [500, 320],
        [568, 320],
        [844, 390],
      ]) {
        await p.setViewportSize({ width, height });
        await p.waitForTimeout(100);
        await choose("Cavaquinho");
        assert.equal(await p.locator(".string").count(), 4);
        await p.locator(".s0").tap();
        await choose(en ? "Guitar" : "Violão");
        assert.equal(await p.locator(".string").count(), 6);
        assert.equal(await picker.innerText(), en ? "Guitar" : "Violão");
        assert.equal(
          await p.getByRole("switch").getAttribute("aria-checked"),
          "true",
        );
        assert.ok(
          await p.locator(".top").evaluate((el) => {
            const group = el.firstElementChild.getBoundingClientRect(),
              toggle = el.lastElementChild.getBoundingClientRect();
            return (
              group.right <= toggle.left &&
              toggle.right <= el.getBoundingClientRect().right + 1 &&
              [...el.querySelectorAll("button")].every(
                (b) =>
                  b.getBoundingClientRect().height >= 44 &&
                  b.scrollWidth <= b.clientWidth + 1,
              )
            );
          }),
        );
        if (process.env.TRACE && engine === chromium)
          await p.screenshot({ path: "/tmp/pj-pill" + width + en + ".png" });
        await p.getByRole("switch").tap();
        assert.equal(
          await p.getByRole("switch").getAttribute("aria-checked"),
          "false",
        );
      }
      await p.reload();
      await p.waitForFunction(
        () => document.querySelectorAll(".string").length === 6,
      );
      assert.equal(await picker.innerText(), en ? "Guitar" : "Violão");
    }
    console.log(engine.name(), "instrumentos, Auto e persistência OK");
  } finally {
    await browser.close();
  }
}
