import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
for (const engine of [chromium, webkit]) {
  const b = await engine.launch(
    engine === chromium ? { channel: "chrome" } : {},
  );
  try {
    const p = await b.newPage({ isMobile: true, hasTouch: true });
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
    const screen = async (width, height, tag) => {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(120);
      const sizes = await p.evaluate(() => [
        document.documentElement.scrollWidth,
        document.documentElement.scrollHeight,
      ]);
      if (process.env.TRACE && engine === chromium)
        await p.screenshot({ path: "/tmp/pj-" + tag + width + ".png" });
      assert.deepEqual(sizes, [width, height], tag + width + " " + sizes);
    };
    const tap = (n) =>
      p.getByRole("button", { name: n, exact: true }).first().tap();
    await p.locator(".instrument-picker").tap();
    await p.getByRole("menuitemradio", { name: "Violão", exact: true }).tap();
    await p.locator(".s5").tap();
    for (const [w, h] of [
      [320, 568],
      [568, 320],
      [844, 390],
      [667, 375],
      [390, 844],
    ])
      await screen(w, h, "tuner");
    assert.equal(await p.locator(".s5").getAttribute("aria-pressed"), "true");
    await tap("Metrônomo");
    await tap("Aumentar BPM");
    await tap("Iniciar");
    for (const [w, h] of [
      [568, 320],
      [844, 390],
      [375, 667],
    ])
      await screen(w, h, "metro");
    assert.equal(await p.locator(".wheel b").innerText(), "101");
    await tap("Parar");
    await tap("Opções");
    await screen(568, 320, "options");
    await tap("30 min");
    await tap("Acordes");
    await tap("Quadradinhos");
    for (const [w, h] of [
      [320, 568],
      [568, 320],
      [844, 390],
      [667, 375],
      [390, 844],
    ])
      await screen(w, h, "chords");
    await p.locator(".shape").first().tap();
    await screen(568, 320, "diagram");
    await tap("Fechar");
    await tap("Configurações");
    await screen(667, 375, "settings");
    await tap("Fechar");
    await p.reload();
    await p.waitForFunction(
      () =>
        document
          .querySelector(".instrument-picker")
          ?.getAttribute("data-value") === "1",
    );
    console.log(engine.name(), "rotação OK");
  } finally {
    await b.close();
  }
}
