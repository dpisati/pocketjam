import assert from "node:assert/strict";
import { withVirtualString } from "./virtual-string.mjs";
await withVirtualString(async (p, engine) => {
  for (const repeat of [false, true]) {
    const results = await p.evaluate(async (repeat) => {
      const { c, dest } = window,
        hz = repeat ? 493.88 : 392;
      const buf = c.createBuffer(
        1,
        Math.round(c.sampleRate * 2.75),
        c.sampleRate,
      );
      const x = buf.getChannelData(0);
      let seed = 17,
        phase = 0,
        lp = 0;
      const noise = () =>
        (2 * (seed = (16807 * seed) % 2147483647)) / 2147483647 - 1;
      for (let i = 0; i < x.length; i++) {
        const t = i / c.sampleRate,
          age = repeat && t >= 1.36 ? t - 1.36 : t;
        const cents =
          (t < 0.25
            ? -20
            : t < 0.85
              ? -20 + 20 * (t - 0.25)
              : t < 1.2
                ? -8 + (5 * (t - 0.85)) / 0.35
                : -3) +
          0.75 * Math.sin(t * 24) +
          3 * Math.exp(-age / 0.035);
        phase += (2 * Math.PI * hz * 2 ** (cents / 1200)) / c.sampleRate;
        lp = 0.9 * lp + 0.1 * noise();
        x[i] =
          0.085 *
            Math.min(1, age / 0.005) *
            Math.exp(-age / (repeat ? 0.245 : 0.445)) *
            (Math.sin(phase) +
              0.48 * Math.sin(phase * 2.0001) +
              0.15 * Math.sin(phase * 3.0003)) +
          0.0017 * (noise() + lp + 0.3 * Math.sin(t * 377));
      }
      const s = c.createBufferSource();
      s.buffer = buf;
      s.connect(dest);
      const start = performance.now(),
        hits = window.hits;
      s.start();
      const frames = [];
      while (performance.now() - start < 2890) {
        const t = performance.now() - start;
        const v = document
          .querySelector(".numbers")
          .innerText.match(/([+-]?\d+) cents/);
        frames.push([
          Math.round(t),
          v ? +v[1] : null,
          !!document.querySelector(".confirmation"),
          document.querySelector(".meter").dataset.zone,
        ]);
        await new Promise(requestAnimationFrame);
      }
      const median = (a, b) => {
        const values = frames
          .filter(([t, c]) => t >= a && t < b && c != null)
          .map((f) => f[1])
          .sort((x, y) => x - y);
        return values[Math.floor(values.length / 2)];
      };
      return {
        first: frames.find((f) => f[2])?.[0] ?? -1,
        visible:
          frames.at(-1)[0] -
          (frames.filter((f) => f[1] == null).length * 2890) / frames.length,
        hits: window.hits - hits,
        stages: [median(215, 375), median(860, 1060), median(1520, 1770)],
        zones: [...new Set(frames.map((f) => f[3]))],
      };
    }, repeat);
    console.log(engine.name(), repeat, JSON.stringify(results));
    if (!process.env.BASELINE) {
      assert.equal(results.hits, 1);
      assert.ok(results.first >= 1240 && results.first < 2220);
      assert.ok(
        results.zones.includes("close") && results.zones.includes("inside"),
      );
    }
    await p.waitForTimeout(1100);
  }
});
