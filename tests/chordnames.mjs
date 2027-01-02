import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
for (const engine of [chromium, webkit]) {
  const b = await engine.launch(
    engine === chromium ? { channel: "chrome" } : {},
  );
  try {
    const p = await b.newPage({
      viewport: { width: 320, height: 568 },
      hasTouch: true,
      isMobile: true,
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
    await p.locator(".tools button").nth(2).tap();
    const tap = async (s) => p.locator(s).first().tap();
    const pairs = await p
      .locator(".shape")
      .evaluateAll((cards) =>
        Object.fromEntries(
          cards.map((c) => [
            c.querySelector("b").textContent,
            c.querySelector("span").textContent,
          ]),
        ),
      );
    assert.deepEqual(
      [pairs.A, pairs.Am, pairs.A7, pairs["C#m"], pairs.Eb],
      [
        "Lá maior",
        "Lá menor",
        "Lá com sétima",
        "Dó sustenido menor",
        "Mi bemol maior",
      ],
    );
    await tap(".picker button:nth-child(2)");
    await tap(".groups button:nth-child(3)");
    await tap(".sequence");
    await tap('[data-value="Quadradinho de A"][role="menuitemradio"]');
    assert.match(
      await p.locator(".sequence").innerText(),
      /Quadradinho de A \(Lá\)/,
    );
    for (const lang of ["pt", "en"]) {
      if (lang === "en") {
        await p
          .getByRole("button", { name: "Configurações", exact: true })
          .tap();
        await p.getByText("English", { exact: true }).tap();
        await p.getByRole("button", { name: "Close", exact: true }).tap();
      }
      for (const [width, height] of [
        [320, 568],
        [568, 320],
        [390, 844],
        [844, 390],
      ]) {
        await p.setViewportSize({ width, height });
        await p.waitForTimeout(140);
        if (process.env.TRACE && engine === chromium)
          await p.screenshot({ path: "/tmp/pj-name" + lang + width + ".png" });
        assert.ok(
          await p.evaluate(
            () =>
              document.querySelectorAll(".loopcards .shape span").length ===
                4 &&
              [
                ...document.querySelectorAll(
                  ".loopcards .shape span,.sequence span,.loopcards svg",
                ),
              ].every(
                (e) =>
                  e.clientHeight > 0 &&
                  e.getBoundingClientRect().top >=
                    e.parentElement.getBoundingClientRect().top - 1 &&
                  e.getBoundingClientRect().bottom <=
                    e.parentElement.getBoundingClientRect().bottom + 1 &&
                  e.getBoundingClientRect().bottom <= innerHeight &&
                  e.scrollWidth <= e.clientWidth + 1,
              ),
          ),
        );
      }
      if (lang === "pt") {
        await tap(".groups button:last-child");
        await tap(".filters button:last-child");
        await tap('[data-value="1"][role=menuitemradio]');
        await tap(".sequence");
        await tap('[data-value="Com sétimas"][role=menuitemradio]');
        await p.setViewportSize({ width: 320, height: 568 });
      }
    }
    console.log(engine.name(), "chord names OK");
  } finally {
    await b.close();
  }
}
