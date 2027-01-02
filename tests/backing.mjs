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
    const url = new URL("/app", process.env.URL || "http://localhost:3000");
    await p.addInitScript(() =>
      Object.defineProperty(navigator, "mediaDevices", { value: undefined }),
    );
    const requests = [];
    p.on("request", (r) => {
      if (r.url().startsWith("http") && new URL(r.url()).origin !== url.origin)
        requests.push(r.url());
    });
    await p.addInitScript(() => {
      if (!localStorage.getItem("pocketjam.language"))
        localStorage.setItem("pocketjam.language", "pt");
    });
    await p.goto(url.href);
    await p.getByRole("button", { name: "Afinador", exact: true }).waitFor();
    for (const en of [false, true]) {
      if (en) {
        await p
          .getByRole("button", { name: "Configurações", exact: true })
          .tap();
        await p.getByRole("button", { name: "English", exact: true }).tap();
        await p.getByRole("button", { name: "Light", exact: true }).tap();
        await p.getByRole("button", { name: "Close", exact: true }).tap();
      }
      const nav = p.locator(".tools button");
      assert.deepEqual(
        await nav.allTextContents(),
        en
          ? ["Tuner", "Metronome", "Chords", "Backing", "Songbook"]
          : ["Afinador", "Metrônomo", "Acordes", "Bases", "Repertório"],
      );
      await nav.nth(3).tap();
      assert.equal(
        await p
          .locator(
            '.videos a[target="_blank"][href^="https://www.youtube.com/watch"]',
          )
          .count(),
        10,
      );
      assert.equal(
        await p
          .locator("main iframe,main form,.base-tabs,.back-play,.tracks,.songs")
          .count(),
        0,
      );
      for (const [width, height] of [
        [320, 568],
        [568, 320],
        [390, 844],
        [844, 390],
      ]) {
        await p.setViewportSize({ width, height });
        await p.waitForTimeout(110);
        if (process.env.TRACE && engine === chromium)
          await p.screenshot({ path: "/tmp/pj-four" + width + en + ".png" });
        assert.ok(
          await p.evaluate(() =>
            [
              document.documentElement,
              document.querySelector(".videos"),
              document.querySelector(".tools"),
            ].every((e) => e.scrollWidth <= e.clientWidth + 1),
          ),
        );
        await p.locator(".videos a").last().scrollIntoViewIfNeeded();
        await p.locator(".videos a").first().scrollIntoViewIfNeeded();
      }
      await nav.first().tap();
      await p.setViewportSize({ width: 320, height: 568 });
    }
    assert.deepEqual(requests, []);
    console.log(engine.name(), "5 tabs / 10 links / no external requests");
  } finally {
    await b.close();
  }
}
