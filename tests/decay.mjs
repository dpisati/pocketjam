import { instruments } from "../lib/tuning.mjs";
import assert from "node:assert/strict";
import { withVirtualString } from "./virtual-string.mjs";
await withVirtualString(async (p, engine) => {
  const base = !!process.env.BASELINE;
  const metrics = [];
  for (const [i, { notes, labels }] of instruments.entries()) {
    if (i) {
      await p.locator(".instrument-picker").tap();
      await p.getByRole("menuitemradio", { name: "Guitar" }).tap();
    }
    for (const [index, hz] of notes.entries()) {
      const result = await p.evaluate(
        async ({ hz, label }) => {
          const { c, dest } = window;
          const buf = c.createBuffer(
            1,
            Math.round(1.85 * c.sampleRate),
            c.sampleRate,
          );
          let phase = 0,
            seed = 8,
            lp = 0;
          const noise = () =>
            (2 * (seed = (16807 * seed) % 2147483647)) / 2147483647 - 1;
          const x = buf.getChannelData(0);
          for (let j = 0; j < x.length; j++) {
            const t = j / c.sampleRate;
            const cents = 14 + 7 * Math.exp(-t / 0.05) + 1.3 * Math.sin(32 * t);
            phase += (2 * Math.PI * hz * 2 ** (cents / 1200)) / c.sampleRate;
            lp = 0.94 * lp + 0.06 * noise();
            x[j] =
              (t > 1.56
                ? 0
                : 0.055 *
                  Math.min(1, t / 0.004) *
                  Math.exp(-t / 0.278) *
                  (Math.sin(phase) +
                    0.6 * Math.sin(phase * 2.00015 + 0.4) * Math.exp(-t) +
                    0.19 * Math.sin(phase * 3.0004))) +
              0.0018 * (noise() + lp + 0.32 * Math.sin(377 * t));
          }
          const source = c.createBufferSource();
          source.buffer = buf;
          source.connect(dest);
          const start = performance.now(),
            hits = window.hits;
          source.start();
          const readings = [];
          while (performance.now() - start < 2040) {
            const t = Math.round(performance.now() - start);
            const v = document
              .querySelector(".numbers")
              .innerText.match(/([+-]?\d+) cents/);
            if (v)
              readings.push([
                t,
                +v[1],
                document.querySelector(".pin").innerText,
              ]);
            await new Promise(requestAnimationFrame);
          }
          return [
            label,
            readings[0]?.[0],
            readings.at(-1)?.[0],
            Math.max(...readings.map((r) => Math.abs(r[1] - 14))),
            readings.filter((r) => r[2] !== label).length,
            window.hits - hits,
            document.querySelector(".gridface").dataset.mic,
          ];
        },
        { hz, label: labels[index] },
      );
      console.log(engine.name(), ...result);
      metrics.push(result);
    }
  }
  const note = (hz) =>
    p.evaluate((hz) => {
      window.s.frequency.value = hz || 392;
      window.g.gain.value = hz ? 0.32 : 0;
    }, hz);
  await p.locator(".instrument-picker").tap();
  await p.getByRole("menuitemradio", { name: "Cavaquinho" }).tap();
  await note(392);
  await p.waitForFunction(() => !!document.querySelector(".confirmation"));
  const switchDelay = await p.evaluate(async () => {
    const start = performance.now();
    s.frequency.value = 493.88;
    while (
      document.querySelector(".pin").innerText !== "B4" &&
      performance.now() - start < 700
    )
      await new Promise(requestAnimationFrame);
    return Math.round(performance.now() - start);
  });
  await note(0);
  await p.waitForTimeout(420);
  const jump = await p.evaluate(async () => {
    s.frequency.value = 349.6;
    g.gain.setValueAtTime(0.18, c.currentTime);
    g.gain.setValueAtTime(0, c.currentTime + 0.165);
    const start = performance.now();
    let peak = 0;
    while (performance.now() - start < 600) {
      peak = Math.max(
        peak,
        Math.abs(50 - parseFloat(document.querySelector(".pin").style.left)),
      );
      await new Promise(requestAnimationFrame);
    }
    return peak;
  });
  console.log(engine.name(), {
    switchDelay,
    jump,
    median: metrics.map((r) => r[2]).sort((a, b) => a - b)[4],
  });
  if (!base) {
    assert.ok(switchDelay < 285);
    assert.ok(jump < 1);
    for (const [, start, end, err, wrong, hits, status] of metrics) {
      assert.ok(start < 310 && end > 1130 && end < 1970);
      assert.ok(err < 18);
      assert.equal(wrong + hits, 0);
      assert.equal(status, "on");
    }
  }
});
