import { instruments } from "../lib/tuning.mjs";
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
      for (const [i, { notes, labels }] of instruments.entries()) {
        if (i) {
          await p.locator(".instrument-picker").tap();
          await p.getByRole("menuitemradio", { name: "Guitar" }).tap();
        }
        for (const [index, hz] of notes.entries()) {
          if (i) await p.locator(".s" + index).tap();
          const info = await p.evaluate((hz) => {
            const { c, dest } = window;
            const b = c.createBuffer(1, c.sampleRate * 0.8, c.sampleRate);
            let ph = 0;
            const x = b.getChannelData(0);
            for (let j = 0; j < b.length; j++) {
              const t = j / c.sampleRate;
              ph +=
                (2 *
                  Math.PI *
                  hz *
                  2 **
                    ((6 * Math.exp(-t / 0.04) + 2 * Math.sin(30 * t)) / 1200)) /
                c.sampleRate;
              x[j] =
                0.052 *
                Math.min(1, t / 0.005) *
                Math.exp(-t / 0.135) *
                (0.65 * Math.sin(ph) +
                  0.9 * Math.sin(ph * 2.0001) +
                  0.18 * Math.sin(ph * 3.0003));
            }
            const node = c.createBufferSource();
            node.buffer = b;
            node.connect(dest);
            node.start();
            return {
              start: performance.now(),
              rate: c.sampleRate,
              hits: window.hits,
            };
          }, hz);
          await p.waitForFunction(
            () => document.querySelector(".pin .confirmation"),
            null,
            { timeout: 1700 },
          );
          const state = await p.evaluate(() => [
            performance.now(),
            window.hits,
            document.querySelector(".pin").innerText,
          ]);
          console.log(
            engine.name(),
            info.rate,
            i ? "manual" : "auto",
            labels[index],
            state[2],
            Math.round(state[0] - info.start),
            state[1] - info.hits,
          );
          assert.equal(state[2], labels[index]);
          assert.equal(state[1], info.hits + 1);
          await p.waitForTimeout(600);
          assert.equal(await p.locator(".pin .confirmation").count(), 1);
          await p.waitForTimeout(850);
          assert.equal(await p.locator(".pin .confirmation").count(), 0);
        }
      }
    } finally {
      await b.close();
    }
  }),
);
