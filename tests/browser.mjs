import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
const url = new URL("/app", process.env.URL || "http://localhost:3000").href;
for (const engine of [chromium, webkit]) {
  const b = await engine.launch(
    engine === chromium ? { channel: "chrome" } : {},
  );
  try {
    const p = await b.newPage({ isMobile: true, hasTouch: true });
    p.on("pageerror", (err) => console.log(err.message));
    p.on("console", (msg) => console.log(msg.text().slice(0, 100)));
    await p.addInitScript(() => {
      Object.defineProperty(navigator, "mediaDevices", {
        value: {
          getUserMedia: async () => {
            const ctx = new AudioContext();
            void ctx.resume().catch((e) => {
              console.log(e.message);
              throw e;
            });
            const dest = ctx.createMediaStreamDestination(),
              osc = ctx.createOscillator();
            osc.frequency.value = 392;
            window.level = ctx.createGain();
            osc.connect(window.level).connect(dest);
            osc.start();
            window.osc = osc;
            window.track = dest.stream.getAudioTracks()[0];
            return dest.stream;
          },
        },
      });
    });
    const external = [];
    p.on("request", (req) => {
      if (
        req.url().startsWith("http") &&
        new URL(req.url()).origin !== new URL(url).origin
      )
        external.push(req.url());
    });
    await p.addInitScript(() => {
      if (!localStorage.getItem("pocketjam.language"))
        localStorage.setItem("pocketjam.language", "pt");
    });
    await p.goto(url);
    for (const [width, height] of [
      [320, 568],
      [375, 667],
      [390, 844],
      [430, 932],
      [1280, 900],
    ]) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(150);
      console.log(
        engine.name(),
        width,
        await p.evaluate(() => [
          document.body.scrollHeight,
          document.body.scrollWidth,
        ]),
      );
      assert.ok(
        await p.evaluate(
          () =>
            document.body.scrollHeight <= innerHeight &&
            document.body.scrollWidth <= innerWidth,
        ),
      );
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await p.locator('.retry, [data-mic="on"]').waitFor({ timeout: 3500 });
    if (await p.locator(".retry").isVisible()) await p.locator(".retry").tap();
    await p.locator(".numbers").tap();
    await p.evaluate(() => window.osc.context.resume());
    await p.locator(".pin .confirmation").waitFor({ timeout: 4000 });

    await p.waitForTimeout(300);
    const path = () => p.locator(".trace path").getAttribute("d");
    await p.evaluate(() => {
      window.osc.frequency.linearRampToValueAtTime(
        398,
        window.osc.context.currentTime + 0.38,
      );
    });
    await p.waitForTimeout(620);
    const xs = [...(await path()).matchAll(/[LMQ]([0-9.]+)/g)].map(
      (m) => +m[1],
    );
    assert.ok(Math.max(...xs) - Math.min(...xs) > 14);
    await p.evaluate(() => (window.level.gain.value = 0));
    await p.waitForTimeout(105);
    assert.equal(await p.locator(".pin").innerText(), "G4");
    await p.evaluate(() => (window.level.gain.value = 1));
    await p.waitForTimeout(280);
    assert.equal((await path()).split("M").length, 2);
    await p.evaluate(() => (window.level.gain.value = 0));
    // The last note stays for a moment, then the dial clears.
    await p.waitForTimeout(3000);
    assert.equal(await p.locator(".pin").innerText(), "");

    await p.evaluate(() => (window.level.gain.value = 1));
    await p.waitForTimeout(320);
    assert.equal((await path()).split("M").length, 2);
    if (process.env.TRACE)
      await p.screenshot({ path: "/tmp/pocket-trace.png" });
    await p.locator(".s3").click();
    assert.ok((await path()).length < 900);
    console.log("traçado, mudança de alvo e silêncio OK");

    await p
      .locator(".numbers")
      .filter({ hasText: /-\d+ cents/ })
      .waitFor({ timeout: 3000 });
    await p.evaluate(() => (window.osc.frequency.value = 82.407));
    await p.locator(".instrument-picker").tap();
    await p.getByRole("menuitemradio", { name: "Violão", exact: true }).tap();
    await p.locator(".pin .confirmation").waitFor({ timeout: 3000 });
    assert.equal(await p.locator(".pin").innerText(), "E2");
    assert.equal(await p.locator(".string").count(), 6);
    await p.locator(".s5").tap();
    await p
      .locator(".numbers")
      .filter({ hasText: /-\d+ cents/ })
      .waitFor();
    await p.getByRole("switch").tap();
    await p.locator(".pin .confirmation").waitFor();
    console.log("violão E2 e manual OK");
    for (const [instrument, seq] of [
      [
        1,
        [
          [110, "A2"],
          [146.83, "D3"],
          [196, "G3"],
          [246.94, "B3"],
          [329.63, "E4"],
        ],
      ],
      [
        0,
        [
          [293.66, "D4"],
          [392, "G4"],
          [493.88, "B4"],
          [587.33, "D5"],
        ],
      ],
    ]) {
      await p.locator(".instrument-picker").tap();
      await p
        .getByRole("menuitemradio", {
          name: instrument ? "Violão" : "Cavaquinho",
          exact: true,
        })
        .tap();
      for (const [hz, label] of seq) {
        await p.evaluate(
          (f) =>
            window.osc.frequency.setValueAtTime(
              f,
              window.osc.context.currentTime,
            ),
          hz,
        );
        await p.waitForTimeout(380);
        assert.equal(await p.locator(".pin").innerText(), label);
        assert.ok(
          Math.abs(
            parseFloat(
              (await p.locator(".numbers").innerText()).replace(",", "."),
            ) - hz,
          ) < 1,
        );
      }
    }
    await p.evaluate(() =>
      window.osc.frequency.setValueAtTime(110, window.osc.context.currentTime),
    );
    await p.locator(".trace[data-rest=true]").waitFor({ timeout: 4000 });
    assert.equal(await p.locator(".meter p").count(), 0);
    assert.equal(await p.locator(".pin").innerText(), "");
    console.log("Notas e Hz dos dois instrumentos OK");

    await p
      .getByRole("button", { name: "Metrônomo", exact: true })
      .first()
      .tap();
    assert.equal(await p.evaluate(() => window.track.readyState), "ended");
    await p.getByRole("button", { name: "Afinador", exact: true }).tap();
    await p.locator('[data-mic="on"]').waitFor({ timeout: 3500 });
    if (url.includes("3100") && engine === chromium) {
      await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
      await p.context().setOffline(true);
      await p.reload();
      await p.locator(".s0").click();
      await p
        .locator("[role=switch][aria-checked=false]")
        .waitFor({ timeout: 4000 });
      await p
        .getByRole("button", { name: "Metrônomo", exact: true })
        .first()
        .tap();
      await p.locator(".wheel").waitFor();
      await p.locator(".tools button").nth(2).tap();
      await p.locator(".shape").first().waitFor();
      await p.locator(".tools button").nth(3).tap();
      await p.locator(".videos a").first().waitFor();
      assert.equal(await p.locator(".videos a").count(), 10);
      assert.equal(
        await p.evaluate(async () => Boolean(await caches.match("/hits.wav"))),
        false,
      );
      assert.deepEqual(external, []);
      console.log("offline OK");
    }
  } finally {
    await b.close();
  }
}
