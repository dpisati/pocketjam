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
              Object.assign(window, { s, c, g });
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
      const note = (hz) =>
        p.evaluate((hz) => {
          window.s.frequency.value = hz || 392;
          window.g.gain.value = hz ? 0.5 : 0;
        }, hz);
      const shot = async (id) => {
        if (engine === chromium && process.env.TRACE)
          await p.screenshot({ path: "/tmp/pj-stable" + id + ".png" });
      };
      // Stop delivering new audio while the context clock continues.
      await note(392);
      await p.waitForFunction(
        () => document.querySelector(".pin").innerText === "G4",
      );
      await p.evaluate(() => {
        const node = AnalyserNode.prototype;
        const original = node.getFloatTimeDomainData;
        let frozen;
        node.getFloatTimeDomainData = function (buffer) {
          if (!frozen) {
            original.call(this, buffer);
            frozen = buffer.slice();
          }
          buffer.set(frozen);
        };
        window.unfreeze = () => {
          node.getFloatTimeDomainData = original;
        };
      });
      await p.waitForTimeout(680);
      assert.equal(await p.evaluate(() => window.hits), 0);
      assert.equal(
        await p.locator(".meter").getAttribute("data-held"),
        "true",
      );
      await note(null);
      await p.evaluate(() => window.unfreeze());
      for (const guitar of [false, true]) {
        if (guitar) {
          await p.locator(".instrument-picker").tap();
          await p.getByRole("menuitemradio", { name: "Guitar" }).tap();
          await p.locator(".s5").waitFor();
        }
        const hz = guitar ? 82.407 : 391.995;
        for (const [width, height] of [
          [320, 568],
          [568, 320],
          [390, 844],
        ]) {
          await p.setViewportSize({ width, height });
          await p.waitForTimeout(300);
          await p.evaluate(() => {
            window.samples = [];
            window.running = true;
            function measure() {
              if (!window.running) return;
              const boxes = [
                ...document.querySelectorAll(
                  ".wood,.string,.numbers,.instrument",
                ),
              ].flatMap((el) => {
                const r = el.getBoundingClientRect();
                return [r.x, r.y, r.width, r.height];
              });
              const n = document.querySelector(".numbers");
              window.samples.push({
                boxes,
                over:
                  n.scrollWidth > n.clientWidth + 1 ||
                  document.documentElement.scrollWidth > innerWidth + 1 ||
                  document.documentElement.scrollHeight > innerHeight + 1,
                checked: !!document.querySelector(".confirmation"),
                name: document.querySelector(".pin").innerText,
                time: performance.now(),
              });
              requestAnimationFrame(measure);
            }
            measure();
          });
          const hits = await p.evaluate(() => window.hits);
          await note(guitar ? 740 : 110);
          // Long enough for an earlier note to leave the screen.
          await p.waitForTimeout(3000);
          assert.equal(await p.locator(".pin").innerText(), "");
          await note(hz * 2 ** (-26 / 1200));
          await p.waitForTimeout(350);
          await p.evaluate((hz) => {
            const { s, c } = window;
            s.frequency.setValueAtTime(s.frequency.value, c.currentTime);
            s.frequency.linearRampToValueAtTime(
              hz * 2 ** (27 / 1200),
              c.currentTime + 0.45,
            );
          }, hz);
          await p.waitForTimeout(640);
          await note(hz);
          await p.waitForTimeout(290);
          await note(null);
          await p.waitForTimeout(340);
          assert.equal(await p.evaluate(() => window.hits), hits);
          assert.equal(
            await p.evaluate(() => window.samples.some((f) => f.checked)),
            false,
          );
          const from = await p.evaluate(() => performance.now());
          await note(hz);
          await p.locator(".pin .confirmation").waitFor();
          await p.waitForTimeout(190);
          await shot((guitar ? "g" : "c") + width);
          await note(null);
          await p.waitForTimeout(3200);
          const result = await p.evaluate((from) => {
            window.running = false;
            const frames = window.samples;
            return {
              frames: frames.length,
              movement: Math.max(
                ...frames.map((f) =>
                  Math.max(
                    ...f.boxes.map((x, i) => Math.abs(x - frames[0].boxes[i])),
                  ),
                ),
              ),
              overflow: frames.some((f) => f.over),
              delay: Math.round(frames.find((f) => f.checked).time - from),
              hits: window.hits,
              tail: frames.at(-1).name,
            };
          }, from);
          console.log(engine.name(), hz, width, JSON.stringify(result));
          assert.equal(result.movement, 0);
          assert.equal(result.overflow, false);
          assert.equal(result.hits, hits + 1);
          assert.equal(result.tail, "");
          assert.ok(result.delay >= 304);
        }
      }
    } finally {
      await b.close();
    }
  }),
);
