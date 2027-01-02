import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
const url = new URL("/app", process.env.URL || "http://localhost:3100").href;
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
        isMobile: true,
        hasTouch: true,
        viewport: { width: 320, height: 568 },
      });
      p.setDefaultTimeout(6500);
      await p.addInitScript(() => {
        window.hits = 0;
        const connect = AudioNode.prototype.connect;
        AudioNode.prototype.connect = function (d, ...args) {
          if (d === this.context.destination) {
            window.hits++;
            return connect.call(
              this,
              this.context.createMediaStreamDestination(),
            );
          }
          return connect.call(this, d, ...args);
        };
        Object.defineProperty(navigator, "mediaDevices", {
          value: {
            getUserMedia: async () => {
              const c = new AudioContext(),
                g = c.createGain(),
                s = c.createOscillator(),
                dest = c.createMediaStreamDestination();
              g.gain.value = 0;
              s.frequency.value = 392;
              s.connect(g).connect(dest);
              s.start();
              Object.assign(window, { s, c, g, dest });
              return dest.stream;
            },
          },
        });
      });
      await p.goto(url);
      await p.locator(".numbers").tap();
      await p.locator(".retry,[data-mic=on]").waitFor();
      if (await p.locator(".retry").isVisible())
        await p.locator(".retry").tap();
      await p.locator("[data-mic=on]").waitFor();
      await p.evaluate(() => window.c.resume());
      await p.evaluate(() => document.fonts.ready.then(() => true));
      const badge = p.locator(".pin .confirmation");
      const tone = (hz) =>
        p.evaluate((hz) => {
          s.frequency.value = hz || 392;
          g.gain.value = hz ? 0.35 : 0;
        }, hz);
      await tone(392);
      await badge.waitFor();
      await p.waitForTimeout(400);
      await tone(0);
      await p.waitForTimeout(90);
      await tone(392);
      await p.waitForTimeout(480);
      assert.equal(await p.evaluate(() => window.hits), 1);
      const times = await p.evaluate(async () => {
        g.gain.value = 0;
        const from = performance.now();
        let empty, fade, last;
        while (performance.now() - from < 3600) {
          const elapsed = performance.now() - from;
          const check = document.querySelector(".pin .confirmation");
          if (!document.querySelector(".pin").innerText) empty ??= elapsed;
          if (check && +getComputedStyle(check).opacity < 0.98)
            fade ??= elapsed;
          if (!check) last ??= elapsed;
          if (last && empty) break;
          await new Promise(requestAnimationFrame);
        }
        return [empty, fade, last, window.hits];
      });
      console.log(engine.name(), times);
      if (!process.env.BASELINE) {
        // The note stays readable long enough to turn the peg.
        assert.ok(times[0] > 2400 && times[0] < 3200);
        assert.ok(times[1] > 500 && times[1] < 900);
        assert.ok(times[2] > 890 && times[2] < 1150);
        assert.equal(times[3], 1);
      }
      await tone(392);
      await badge.waitFor();
      await p.waitForTimeout(300);
      await tone(0);
      await p.waitForTimeout(380);
      await tone(493.88);
      await p.waitForTimeout(115);
      assert.equal(await badge.count(), 0);
      await badge.waitFor();
      assert.equal(await p.locator(".pin").innerText(), "B4");
      await p.waitForTimeout(360);
      await tone(502);
      await p.waitForTimeout(150);
      assert.equal(await badge.count(), 0);
      assert.equal(await p.evaluate(() => window.hits), 2);
    } finally {
      await b.close();
    }
  }),
);
