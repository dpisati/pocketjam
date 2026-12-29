import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { instruments } from "../lib/tuning.mjs";
await Promise.all(
  [chromium, webkit].map(async (engine) => {
    const b = await engine.launch(
      engine === chromium
        ? {
            channel: "chrome",
            args: ["--autoplay-policy=no-user-gesture-required"],
          }
        : {},
    );
    try {
      const p = await b.newPage({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      });
      p.setDefaultTimeout(6500);
      await p.addInitScript(() => {
        Object.defineProperty(navigator, "mediaDevices", {
          value: {
            getUserMedia: async () => {
              const c = new AudioContext(),
                dest = c.createMediaStreamDestination(),
                g = c.createGain();
              g.connect(dest);
              g.gain.value = 0.6;
              const s = c.createOscillator();
              s.setPeriodicWave(
                c.createPeriodicWave(
                  new Float32Array(5),
                  new Float32Array([0, 0.74, 1, 0.55, 0.3]),
                ),
              );
              s.frequency.value = 293.66;
              s.connect(g);
              s.start();
              const noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
              const x = noise.getChannelData(0);
              for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
              const src = c.createBufferSource(),
                n = c.createGain();
              src.buffer = noise;
              src.loop = true;
              n.gain.value = 0.001;
              src.connect(n).connect(dest);
              src.start();
              Object.assign(window, { s, g, n, c });
              return dest.stream;
            },
          },
        });
      });
      await p.addInitScript(() => {
        if (!localStorage.getItem("pocketjam.language"))
          localStorage.setItem("pocketjam.language", "pt");
      });
      await p.goto(
        new URL("/app", process.env.URL || "http://localhost:3100").href,
      );
      await p.locator(".numbers").tap();
      await p.locator(".retry,[data-mic=on]").waitFor();
      console.log(
        engine.name(),
        "start",
        await p.locator(".meter p").innerText(),
      );
      if (await p.locator(".retry").isVisible())
        await p.locator(".retry").tap();
      await p.evaluate(() => window.c.resume());
      await p.locator("[data-mic=on]").waitFor();
      let maxHz = 0,
        maxCents = 0,
        count = 0;
      for (const inst of instruments) {
        if (inst.labels.length === 6) {
          await p.locator(".instrument-picker").tap();
          await p.getByRole("menuitemradio", { name: "Violão" }).tap();
        }
        for (const [i, label] of inst.labels.entries()) {
          let positions = [];
          for (const delta of [-30, 0, 30]) {
            const freq = inst.notes[i] * 2 ** (delta / 1200);
            await p.evaluate(
              (f) => s.frequency.setValueAtTime(f, c.currentTime),
              freq,
            );
            await p.waitForTimeout(delta === -30 ? 600 : 440);
            const [name, text, direction, x, trace] = await p.evaluate(() => [
              document.querySelector(".pin").innerText,
              document.querySelector(".numbers").innerText,
              document.querySelector(".meter p").innerText,
              parseFloat(document.querySelector(".pin").style.left),
              document.querySelector(".trace path").getAttribute("d"),
            ]);
            const m = text
              .replace(",", ".")
              .match(/([\d.]+) Hz.*?([+-]?\d+) cents.*Alvo (\w+)/);
            console.log(engine.name(), label, delta, text, direction);
            assert.ok(m && m[3] === label && name === label);
            assert.ok(
              direction.includes(
                delta < 0 ? "Aperte" : delta > 0 ? "Afrouxe" : "No tom",
              ),
            );
            maxHz = Math.max(maxHz, Math.abs(freq - Number(m[1])));
            maxCents = Math.max(maxCents, Math.abs(delta - Number(m[2])));
            assert.ok(
              trace &&
                Math.abs(+trace.trim().split(/[ML]/).at(-1).split(" ")[0] - x) <
                  0.05,
            );
            positions.push(x);
            count++;
          }
          assert.ok(
            positions[0] < 33 &&
              Math.abs(positions[1] - 50) < 3 &&
              positions[2] > 67,
          );
        }
      }
      console.log(engine.name(), { maxHz, maxCents, count });
      assert.ok(maxHz < 1 && maxCents < 3);
      await p.evaluate(() =>
        g.gain
          .setValueAtTime(0.6, c.currentTime)
          .exponentialRampToValueAtTime(0.00001, c.currentTime + 1.4),
      );
      await p.waitForTimeout(400);
      assert.equal(await p.locator(".pin").innerText(), "E4");
      await p.waitForTimeout(1600);
      assert.equal(await p.locator(".pin").innerText(), "");
      await p.evaluate(() => (n.gain.value = 0.08));
      await p.waitForTimeout(900);
      assert.equal(await p.locator(".pin").innerText(), "");
      await p.evaluate(() => (n.gain.value = 0));
      await p.waitForTimeout(1500);
      assert.equal(await p.locator(".trace").getAttribute("data-rest"), "true");
      assert.match(await p.locator(".trace path").getAttribute("d"), /L50 0$/);
      console.log(engine.name(), "decay, noise, silence OK");
    } finally {
      await b.close();
    }
  }),
);
