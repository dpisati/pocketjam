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
    await tap("Acordes");
    const swipe = async (el, dx, dy = 0) =>
      el.evaluate(
        (node, [x, y]) => {
          for (const type of ["touchstart", "touchend"]) {
            const event = new Event(type, { bubbles: true });
            Object.assign(event, {
              touches:
                type === "touchstart" ? [{ clientX: 100, clientY: 100 }] : [],
              changedTouches: [{ clientX: 100 + x, clientY: 100 + y }],
            });
            node.dispatchEvent(event);
          }
        },
        [dx, dy],
      );
    const cards = p.locator(".shape");
    const names = await cards.locator("b").allTextContents();
    const modal = p.locator(".library dialog[open]");
    await swipe(cards.first(), 15, 90);
    assert.equal(await modal.count(), 0);
    await swipe(cards.first(), -72);
    await modal.waitFor();
    assert.ok(
      (await modal.locator("h2").innerText()).startsWith(names[1] + " ·"),
    );
    await swipe(modal, 72);
    assert.ok(
      (await modal.locator("h2").innerText()).startsWith(names[0] + " ·"),
    );
    await tap("Fechar");
    const counts = [];
    for (let i = 0; i < 4; i++) {
      await tap("Configurações");
      await tap("Nível musical");
      await p
        .locator('[role="menuitemradio"][data-value="' + String(i) + '"]')
        .tap();
      await tap("Fechar");
      counts.push(await p.locator(".shape").count());
      assert.equal(await p.locator(".shape .difficulty").count(), 264);
      await tap("Quadradinhos");
      await tap("Trilha");
      const shapes = () => p.locator(".loopcards .shape b").allTextContents();
      assert.deepEqual(await shapes(), ["C", "A7", "Dm", "G7"]);
      await swipe(cards.first(), -72);
      assert.deepEqual(await shapes(), ["D", "B7", "Em", "A7"]);
      await swipe(cards.first(), 72);
      await tap("Próximo exercício");
      assert.deepEqual(await shapes(), ["D", "B7", "Em", "A7"]);
      await tap("Exercício anterior");
      for (const [name, count] of [
        ["Trilha", 92],
        ["Primeiros", 7],
        ["CAGED", 5],
        ["Por tom", 16],
      ]) {
        await tap(name);
        await tap("Sequência");
        await p.locator(".choice-list .difficulty").first().waitFor();
        assert.equal(
          await p.locator(".choice-list .difficulty").count(),
          count,
        );
        await p.keyboard.press("Escape");
      }
      await tap("Acordes");
    }
    console.log("níveis", counts);
    assert.deepEqual(counts, [264, 264, 264, 264]);
    assert.equal(counts[3], 264);
    await tap("Configurações");
    await tap("Nível musical");
    await p.locator('[role="menuitemradio"][data-value="' + "0" + '"]').tap();
    await tap("Fechar");

    assert.equal(await p.locator(".shape").count(), 264);

    await p.getByLabel("Buscar acorde").fill("Dó maior");
    await p.locator(".shape").first().tap();
    await p.locator(".library dialog[open]").waitFor();
    await tap("Fechar");
    await tap("Quadradinhos");
    assert.equal(await p.locator(".shape").count(), 4);

    await tap("CAGED");
    assert.equal(await p.locator(".shape").count(), 4);
    await tap("Por tom");
    assert.equal(await p.locator(".shape").count(), 4);
    await tap("CAGED");
    await tap("Sequência");
    await p
      .locator('[role=menuitemradio][data-value="Quadradinho de A"]')
      .tap();
    assert.equal(
      await p.locator(".loopcards .shape").first().locator(".barre").count(),
      1,
    );
    assert.equal(
      await p.locator(".loopcards .shape").first().locator("circle").count(),
      0,
    );
    const chosen = await p.locator(".sequence").getAttribute("data-value");
    await p.reload();
    await tap("Acordes");
    await p.waitForFunction(
      (v) =>
        document.querySelector(".sequence")?.getAttribute("data-value") === v,
      chosen,
    );
    await tap("Configurações");
    await p.getByRole("button", { name: "English", exact: true }).tap();
    await tap("Close");
    for (const [width, height] of [
      [284, 503],
      [320, 568],
      [390, 844],
      [430, 932],
    ]) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(140);
      assert.ok(
        await p.evaluate(
          () =>
            document.body.scrollWidth <= innerWidth &&
            [...document.querySelectorAll(".loopcards svg")].every(
              (svg) =>
                svg.getBoundingClientRect().bottom <=
                document.querySelector(".tools").getBoundingClientRect().top +
                  1,
            ) &&
            document.querySelector(".results").scrollWidth <=
              document.querySelector(".results").clientWidth,
        ),
      );
      if (process.env.TRACE && width === 390)
        await p.screenshot({ path: "/tmp/pj-library.png" });
    }
    await p.reload();
    await tap("Metronome");
    await tap("Options");
    await tap("Wood");
    await tap("Tuner");
    await p.locator(".instrument-picker").tap();
    await p.getByRole("menuitemradio", { name: "Guitar", exact: true }).tap();
    await tap("How to tune");
    await p.getByText(/Turn the tuning/).waitFor();
    console.log(engine.name(), "PT, EN, diagramas e sequências OK");
  } finally {
    await browser.close();
  }
}
