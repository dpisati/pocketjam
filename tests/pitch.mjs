import { pitch, measure } from "../lib/pitch.mjs";
import { notes, instruments } from "../lib/tuning.mjs";
import test from "node:test";
import assert from "node:assert/strict";
for (const rate of [44100, 48000])
  for (const { notes } of instruments)
    notes.forEach((f, i) =>
      test(rate + " Hz / " + f, () => {
        for (const shift of [-70, -10, 0, 5, 60]) {
          const x = Float32Array.from({ length: 2048 }, (_, k) => {
            const a = (2 * Math.PI * k * f * 2 ** (shift / 1200)) / rate;
            return (
              0.3 * Math.sin(a) +
              0.19 * Math.sin(2 * a) +
              0.07 * Math.sin(3 * a)
            );
          });
          const m = measure(pitch(x, rate), notes);
          assert.equal(m.index, i);
          assert.ok(Math.abs(m.cents - shift) < 1);
        }
      }),
    );
test("silêncio e escolha manual", () => {
  assert.equal(pitch(new Float32Array(2048), 48000), null);
  assert.equal(measure(notes[3], notes, 0).cents, 1200);
});
test("ruído e decaimento de corda com harmônicos", () => {
  let seed = 7;
  const noise = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
  assert.equal(
    pitch(
      Float32Array.from({ length: 2048 }, () => noise() * 0.08),
      48000,
    ),
    null,
  );
  for (const { notes } of instruments)
    for (const hz of notes) {
      const signal = Float32Array.from({ length: 2048 }, (_, i) => {
        const a = (2 * Math.PI * i * hz) / 48000;
        return (
          Math.exp(-i / 3700) *
            (0.23 * Math.sin(a) +
              0.32 * Math.sin(2 * a) +
              0.08 * Math.sin(3 * a)) +
          0.004 * noise()
        );
      });
      assert.ok(Math.abs(pitch(signal, 48000) - hz) < 1);
    }
});
