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
      await p.goto(
        new URL("/app", process.env.URL || "http://localhost:3100").href,
      );
      await p.locator(".numbers").tap();
      await p.locator(".retry,[data-mic=on]").waitFor();
      console.log(
        engine.name(),
        "start",
        await p.locator(".gridface").getAttribute("data-mic"),
      );
      if (await p.locator(".retry").isVisible())
        await p.locator(".retry").tap();
      await p.evaluate(() => window.c.resume());
      await p.locator("[data-mic=on]").waitFor();
      await p.evaluate(() => {
        window.traceFrames = [];
        const start = performance.now();
        function read() {
          const path = document.querySelector(".trace path"),
            d = path.getAttribute("d");
          window.traceFrames.push([
            performance.now() - start,
            parseFloat(document.querySelector(".pin").style.left),
            document.querySelector(".pin").innerText,
            d.split("M").length - 1,
            parseFloat(d.split("L").at(-1)),
            d.split("Q").length,
          ]);
          if (performance.now() - start < 9000) requestAnimationFrame(read);
        }
        s.frequency.value = 399;
        read();
      });
      const snap = async (id) => {
        if (process.env.TRACE && engine === chromium)
          await p.screenshot({
            path: "/tmp/pj-state" + id + ".png",
            clip: { x: 0, y: 60, width: 390, height: 400 },
          });
      };
      await p.waitForTimeout(800);
      await snap(1);
      await p.evaluate(() => {
        g.gain.setValueAtTime(0, c.currentTime);
        g.gain.setValueAtTime(0.6, c.currentTime + 0.09);
      });
      await p.waitForTimeout(350);
      assert.equal(await p.locator(".pin").innerText(), "G4");
      await p.evaluate(() => {
        g.gain.value = 0;
        n.gain.value = 0.09;
        window.noiseAt = window.traceFrames.at(-1)[0];
      });
      // The last note stays on screen, dimmed, before the dial clears.
      await p.waitForTimeout(920);
      assert.equal(await p.locator(".pin").innerText(), "G4");
      await p.locator(".meter[data-held=true]").waitFor();
      await p.waitForTimeout(2500);
      await snap(2);
      assert.equal(await p.locator(".pin").innerText(), "");
      assert.match(await p.locator(".numbers").innerText(), /— Hz/);
      await p.evaluate(() => (n.gain.value = 0));
      await p.waitForTimeout(520);
      await snap(3);
      await p.evaluate(() => {
        window.resumeAt = window.traceFrames.at(-1)[0];
        s.frequency.value = 486;
        g.gain.value = 0.6;
      });
      await p.waitForTimeout(430);
      await snap(4);
      assert.equal(await p.locator(".pin").innerText(), "B4");
      const { f, t, u } = await p.evaluate(() => ({
        f: window.traceFrames,
        t: window.noiseAt,
        u: window.resumeAt,
      }));
      const idle = f.filter(([at]) => at > t + 3400 && at < u);
      assert.ok(
        idle.length &&
          idle.every(([, x, note]) => Math.abs(x - 50) < 0.45 && !note),
      );
      assert.ok(
        f
          .slice(3)
          .every(
            ([, x, , segments, end]) =>
              segments === 1 && Math.abs(x - end) < 0.02,
          ),
      );
      assert.ok(
        f
          .filter(([at]) => at > 600 && at < t)
          .every(([, , note]) => note === "G4"),
      );
      console.log(
        engine.name(),
        f.length,
        "frames",
        idle.length,
        "rest frames",
        "response ms",
        Math.round(f.find(([at, x]) => at > u && x < 47)[0] - u),
      );
    } finally {
      await b.close();
    }
  }),
);
