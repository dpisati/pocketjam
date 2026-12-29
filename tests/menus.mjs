import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
for (const engine of [chromium, webkit]) {
  const b = await engine.launch(
    engine === chromium ? { channel: "chrome" } : {},
  );
  try {
    const p = await b.newPage({
      isMobile: true,
      hasTouch: true,
      viewport: { width: 320, height: 568 },
    });
    p.setDefaultTimeout(5000);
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
    const tap = (name) =>
      p.getByRole("button", { name, exact: true }).first().tap();
    async function shot(n) {
      if (process.env.TRACE && engine === chromium) {
        await p.waitForTimeout(220);
        await p.screenshot({ path: "/tmp/pj-" + n + ".png" });
      }
    }
    await shot("closed");
    await tap("Instrumento");
    await shot("open");
    await p.keyboard.press("End");
    await p.keyboard.press("Enter");
    assert.equal(await p.locator(".instrument-picker").innerText(), "Violão");
    await tap("Configurações");
    assert.ok(
      await p.locator(".settings .choice").evaluateAll((nodes) =>
        nodes.every((n) => {
          const r = n.getBoundingClientRect(),
            icon = n.querySelector("svg").getBoundingClientRect();
          return (
            r.right - icon.right >= 12 &&
            Math.abs((r.top + r.bottom - icon.top - icon.bottom) / 2) < 1
          );
        }),
      ),
    );
    await tap("Nível musical");
    await shot("skill");
    await p.keyboard.press("Escape");
    assert.ok(await p.locator(".settings").isVisible());
    await tap("Fechar");
    await tap("Acordes");
    await tap("Quadradinhos");
    await tap("Sequência");
    await shot("sequence");
    await p
      .getByRole("menuitemradio", {
        name: "Quadradinho de D (Ré)",
        exact: true,
      })
      .tap();
    assert.deepEqual(await p.locator(".shape b").allInnerTexts(), [
      "D",
      "B7",
      "Em",
      "A7",
    ]);
    await tap("Sequência");
    await p
      .getByRole("menuitemradio", {
        name: "Quadradinho de G (Sol)",
        exact: true,
      })
      .tap();
    assert.deepEqual(await p.locator(".shape b").allInnerTexts(), [
      "G",
      "E7",
      "Am",
      "D7",
    ]);
    await tap("Metrônomo");
    await tap("Opções");
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [568, 320],
    ]) {
      await p.setViewportSize({ width, height });
      await shot("opts" + width);
      const vol = p.locator(".volume-footer");
      const box = await vol.boundingBox();
      assert.ok(box.y + box.height <= height);
      await tap("30 min");
      assert.equal((await vol.boundingBox()).y, box.y);
    }
    console.log(engine.name(), "menu, teclado, Ré, Sol e rodapé OK");
  } finally {
    await b.close();
  }
}
