import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
const example = "[Cmaj7]Teste [Dm9]curto\nG7      Am7\nUm dois três";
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
    p.setDefaultTimeout(4500);
    await p.addInitScript(() =>
      localStorage.setItem("pocketjam.language", "pt"),
    );
    await p.addInitScript(() =>
      Object.defineProperty(navigator, "mediaDevices", { value: undefined }),
    );
    await p.goto(
      new URL("/app", process.env.URL || "http://localhost:3000").href,
    );
    const tap = (name) =>
      p.getByRole("button", { name, exact: true }).first().tap();
    const shot = async (n) => {
      if (process.env.TRACE && engine === chromium)
        await p.screenshot({ path: "/tmp/pj-" + n + ".png" });
    };
    await tap("Configurações");
    await tap("Claro");
    await shot("prefs");
    await tap("Fechar");
    await tap("Repertório");
    assert.equal(await p.locator(".songlist .songrow").count(), 101);
    assert.equal(await p.locator(".pdf-tag").count(), 83);
    await p.getByText("Faixa Amarela").tap();
    assert.equal(await p.locator(".sheet-reader img").count(), 3);
    await p.locator(".sheet-reader > .sheet-chords:first-child").waitFor();
    async function checkControls() {
      const chart = await p.locator(".chart").boundingBox();
      const controls = await p.locator(".song-scroll").boundingBox();
      const nav = await p.locator("nav.tools").boundingBox();
      assert.ok(
        chart.y + chart.height <= controls.y + 1 &&
          controls.y + controls.height <= nav.y + 1,
      );
    }
    await checkControls();
    await tap("Ampliar");
    const speed = p.getByRole("slider", { name: "Velocidade da rolagem" });
    const track = await speed.boundingBox();
    await speed.tap({ position: { x: track.width - 3, y: track.height / 2 } });
    assert.equal(await speed.inputValue(), "3");
    const scrollTop = () => p.locator(".chart").evaluate((el) => el.scrollTop);
    await tap("Rolagem automática");
    await p.waitForFunction(
      () => document.querySelector(".chart").scrollTop > 10,
    );
    await tap("Pausar rolagem");
    const paused = await scrollTop();
    await p.waitForTimeout(150);
    assert.equal(await scrollTop(), paused);
    await tap("Rolagem automática");
    await p.locator(".score-page button").first().tap({ force: true });
    await p.locator(".song-chord[open] svg[role=img]").waitFor();
    await tap("Fechar");
    const strip = p.locator(".sheet-chords button");
    await strip.first().tap();
    const title = p.locator("#song-shape-title");
    await title.evaluate((node) => {
      for (const type of ["touchstart", "touchend"]) {
        const ev = new Event(type, { bubbles: true });
        Object.assign(ev, {
          touches: type === "touchstart" ? [{ clientX: 135, clientY: 60 }] : [],
          changedTouches: [{ clientX: 30, clientY: 60 }],
        });
        node.dispatchEvent(ev);
      }
    });
    assert.ok(
      (await title.innerText()).startsWith(
        (await strip.nth(1).innerText()) + " ·",
      ),
    );
    await tap("Fechar");
    await tap("Texto");
    await checkControls();
    await p.waitForFunction(
      () => document.querySelector(".song-scroll input").value === "3",
    );
    await tap("Rolagem automática");
    await p.waitForFunction(
      () => document.querySelector(".chart").scrollTop > 5,
    );
    await p
      .locator(".chart")
      .evaluate((el) => (el.scrollTop = el.scrollHeight));
    await p.getByRole("button", { name: "Rolagem automática" }).waitFor();
    await p.locator(".chart").evaluate((el) => (el.scrollTop = 0));
    await p.locator(".chart b button").first().tap();
    await tap("Fechar");
    assert.equal(
      await p.locator(".chart > .sheet-chords:first-child").count(),
      1,
    );
    assert.equal(
      await p.locator(".sheet-credits").evaluate((el) => el.open),
      false,
    );
    await p.locator(".sheet-credits summary").tap();
    assert.ok(
      await p
        .locator(".sheet-credits")
        .innerText()
        .then((text) => text.includes("Pagodinho")),
    );
    await tap("Voltar");
    await p.getByText("Armadilha").tap();
    await p.locator(".sheet-reader img").evaluate((img) => img.decode());
    await tap("Voltar");
    await tap("Filtrar");
    await p
      .locator('[role="menuitemradio"][data-value="' + "Cartola" + '"]')
      .tap();
    assert.equal(await p.locator(".songlist .songrow").count(), 4);
    await p
      .locator(".songrow")
      .filter({ hasText: "Preciso Me Encontrar" })
      .locator(".favorite")
      .tap();
    await tap("Filtrar");
    await p
      .locator('[role="menuitemradio"][data-value="' + "favorites" + '"]')
      .tap();
    await p.getByLabel("Buscar músicas").fill("preciso");
    assert.equal(await p.locator(".songrow").count(), 1);
    await p.getByLabel("Buscar músicas").fill("outro");
    assert.equal(await p.locator(".songrow").count(), 0);
    await p.getByLabel("Buscar músicas").fill("");
    await tap("Adicionar");
    await p.getByLabel("Título", { exact: true }).fill("Exercício");
    await p.getByLabel("Cifra", { exact: true }).fill(example);
    await tap("Salvar");
    const symbols = async () =>
      p
        .locator(".chart b")
        .allInnerTexts()
        .then((a) => a.filter(Boolean));
    assert.deepEqual(await symbols(), ["C", "Dm", "G", "Am"]);
    await tap("Original");
    assert.deepEqual(await symbols(), ["Cmaj7", "Dm9", "G7", "Am7"]);
    await p.setViewportSize({ width: 568, height: 320 });
    await shot("sheet");
    await p.setViewportSize({ width: 320, height: 568 });
    await tap("Configurações");
    await tap("Nível musical");
    await p.locator('[role="menuitemradio"][data-value="' + "3" + '"]').tap();
    await tap("Fechar");
    await p.reload();
    await tap("Repertório");
    assert.equal(await p.locator("html").getAttribute("data-theme"), "light");
    await tap("Filtrar");
    await p
      .locator('[role="menuitemradio"][data-value="' + "favorites" + '"]')
      .tap();
    assert.equal(await p.locator(".songrow").count(), 1);
    await p.locator(".favorite").tap();
    assert.equal(await p.locator(".songrow").count(), 0);
    await tap("Filtrar");
    await p.locator('[role="menuitemradio"][data-value="' + "" + '"]').tap();
    await p.getByText("Exercício").tap();
    await p.locator(".chart > .sheet-chords:first-child").waitFor();
    await tap("Editar");
    assert.equal(
      await p.getByLabel("Cifra", { exact: true }).inputValue(),
      example,
    );
    await tap("Acordes");
    await tap("Quadradinhos");
    await shot("lightchords");
    await tap("Metrônomo");
    await tap("Opções");
    await shot("lightSlider");
    await p.locator(".metro nav button").first().tap();
    await shot("lightmetro");
    await tap("Afinador");
    await shot("lighttuner");
    console.log(engine.name(), "tema, perfil, cifras locais OK");
  } finally {
    await browser.close();
  }
}
