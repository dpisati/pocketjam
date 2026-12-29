import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
const url = new URL("/app", process.env.URL || "http://localhost:3000").href;
for (const engine of [chromium, webkit]) {
  const b = await engine.launch(
    engine === chromium ? { channel: "chrome" } : {},
  );
  try {
    const p = await b.newPage({ isMobile: true, hasTouch: true });
    p.setDefaultTimeout(4000);
    p.on("pageerror", (e) => console.log(e.message));
    await p.addInitScript(() => {
      Object.defineProperty(navigator, "mediaDevices", {
        value: {
          getUserMedia: async () => {
            throw new DOMException("negado", "NotAllowedError");
          },
        },
      });
      window.clicks = [];
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (time) {
        window.clicks.push(time);
        start.call(this, time);
      };
    });
    await p.addInitScript(() => {
      if (!localStorage.getItem("pocketjam.language"))
        localStorage.setItem("pocketjam.language", "pt");
    });
    await p.goto(url);
    const tap = (n) =>
      p.getByRole("button", { name: n, exact: true }).first().tap();
    for (const [width, height] of [
      [320, 568],
      [375, 667],
      [390, 844],
      [430, 932],
    ]) {
      await p.setViewportSize({ width, height });
      for (const tool of ["Afinador", "Metrônomo"]) {
        await tap(tool);
        await p.waitForTimeout(150);
        if (tool === "Metrônomo")
          assert.ok(
            (await p.locator(".beats button").first().boundingBox()).width >=
              44,
          );
        assert.ok(
          await p.evaluate(
            () =>
              document.body.scrollHeight <= innerHeight &&
              document.body.scrollWidth <= innerWidth,
          ),
        );
      }
    }
    for (const [value, expected] of [
      ["135", "135"],
      ["9", "20"],
      ["399", "300"],
      ["100", "100"],
    ]) {
      await p.locator(".wheel b").tap();
      const input = p.locator(".bpm-field");
      await input.waitFor();
      assert.ok(
        await input.evaluate(
          (el) =>
            el === document.activeElement &&
            el.selectionStart === 0 &&
            el.selectionEnd === el.value.length,
        ),
      );
      await p.keyboard.type(value);
      assert.equal(await input.inputValue(), value);
      await tap("Salvar");
      assert.equal(await p.locator(".wheel b").innerText(), expected);
    }
    await tap("Aumentar BPM");
    await p.locator(".summary button").tap();
    await tap("Menos batidas");
    await tap("Duas iguais");
    await tap("Salvar");
    await tap("Favoritar");
    await p.getByLabel("Nome", { exact: true }).fill("Exercício");
    await tap("Salvar");
    await tap("Iniciar");
    await p.waitForTimeout(1560);
    await tap("Afinador");
    const times = await p.evaluate(() => window.clicks);
    console.log(engine.name(), times);
    assert.ok(times.length >= 5);
    for (let i = 1; i < times.length; i++)
      assert.ok(Math.abs(times[i] - times[i - 1] - 30 / 101) < 0.00001);
    await p.waitForTimeout(400);
    assert.equal(await p.evaluate(() => window.clicks.length), times.length);
    await p.reload();
    await tap("Metrônomo");
    await tap("Histórico");
    await p.getByText("101 BPM").waitFor();
    await tap("Favoritos");
    await p.getByText("Exercício").tap();
    await tap("Tap tempo");
    await p.locator(".tap").tap();
    await p.waitForTimeout(470);
    await p.locator(".tap").tap();
    console.log("tap", await p.locator(".tap b").innerText());
    await tap("Opções");
    const volume = p.locator("input[type=range]");
    const box = await volume.boundingBox();
    assert.ok(box.height >= 44);
    for (const [x, val] of [
      [1, 0],
      [box.width - 1, 100],
      [box.width / 2, 50],
    ]) {
      await p.touchscreen.tap(box.x + x, box.y + box.height / 2);
      assert.ok(Math.abs(Number(await volume.inputValue()) - val) <= 1);
      if (process.env.TRACE)
        await p.screenshot({
          path: "/tmp/pj-volume" + engine.name() + val + ".png",
        });
    }
    await tap("Sino");
    for (const [width, height] of [
      [284, 503],
      [320, 450],
      [375, 667],
      [390, 844],
    ]) {
      await p.setViewportSize({ width, height });
      const list = p.locator(".option-scroll");
      await list.evaluate((el) => (el.scrollTop = el.scrollHeight));
      assert.ok(
        await list.evaluate(
          (el) =>
            el.scrollWidth <= el.clientWidth &&
            document.body.scrollWidth <= innerWidth &&
            document.body.scrollHeight <= innerHeight &&
            el.lastElementChild.getBoundingClientRect().bottom <=
              el.getBoundingClientRect().bottom + 1,
        ),
      );
      await tap("30 min");
    }

    await tap("Afinador");
    await p.getByRole("switch").tap();
    assert.equal(
      await p.getByRole("switch").getAttribute("aria-checked"),
      "false",
    );
  } finally {
    await b.close();
  }
}
