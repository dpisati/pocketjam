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
      viewport: { width: 390, height: 844 },
    });
    p.setDefaultTimeout(4000);
    await p.addInitScript(() => {
      Object.defineProperty(navigator, "mediaDevices", { value: undefined });
      window.clicks = [];
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (t) {
        window.clicks.push(t);
        start.call(this, t);
      };
    });
    await p.addInitScript(() => {
      if (!localStorage.getItem("pocketjam.language"))
        localStorage.setItem("pocketjam.language", "pt");
    });
    await p.goto(
      new URL("/app", process.env.URL || "http://localhost:3000").href,
    );
    const tap = (name) =>
      p.getByRole("button", { name, exact: true }).first().tap();
    await tap("Metrônomo");
    await tap("Tempo 2, ativo");
    await tap("Tempo 3, ativo");
    await p.locator(".summary button").tap();
    await tap("Duas iguais");
    await tap("Salvar");
    await tap("Favoritar");
    await tap("Salvar");
    await p.reload();
    await tap("Metrônomo");
    await p.locator(".beats button[aria-pressed=false]").first().waitFor();
    assert.equal(
      await p.locator(".beats button[aria-pressed=false]").count(),
      2,
    );
    await p.evaluate(() => {
      window.visual = new Set();
      new MutationObserver(() => {
        const active = document.querySelector(".beats .current");
        if (active) window.visual.add(active.innerText);
      }).observe(document.querySelector(".beats"), {
        subtree: true,
        attributes: true,
      });
    });
    await tap("Iniciar");
    await p.waitForTimeout(880);
    if (process.env.TRACE)
      await p.screenshot({ path: "/tmp/pj-mute" + engine.name() + ".png" });
    await p.waitForFunction(() => window.clicks.length >= 8);
    await p.waitForTimeout(110);
    await tap("Parar");
    const times = await p.evaluate(() =>
      window.clicks.map((t) => Math.round((t - window.clicks[0]) * 1000)),
    );
    console.log(engine.name(), times);
    assert.deepEqual(
      times.slice(0, 8),
      [0, 300, 1800, 2100, 2400, 2700, 4200, 4500],
    );
    assert.equal(await p.evaluate(() => window.visual.size), 4);
    await tap("Tempo 2, mudo");
    await tap("Favoritos");
    await p.locator("article button").first().tap();
    assert.equal(
      await p.locator(".beats button[aria-pressed=false]").count(),
      2,
    );
  } finally {
    await b.close();
  }
}
