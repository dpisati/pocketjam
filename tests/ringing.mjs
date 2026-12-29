import { detect } from "../lib/pitch.mjs";
import { createTracker } from "../lib/tracker.mjs";
import { notes } from "../lib/tuning.mjs";
import assert from "node:assert/strict";
let state = 45;
const random = () =>
  (2 * (state = (state * 16807) % 2147483647)) / 2147483647 - 1;
for (const kind of ["ring", "sharp", "bass", "balanced"]) {
  let seen = 0,
    correct = 0,
    hits = 0,
    wrong = 0,
    disp = [];
  for (const rate of [44100, 48000, 96000])
    for (const ratio of [0.38, 0.46, 0.52, 0.6])
      for (const cents of [-2, 0, 2]) {
        const tracker = createTracker(),
          size = rate === 96000 ? 4096 : 2048;
        const target =
          notes[1] * 2 ** (((kind === "sharp" ? 14 : 0) + cents) / 1200);
        const audio = Float32Array.from(
          { length: Math.ceil(0.68 * rate) },
          (_, i) => {
            const t = i / rate,
              p = 2 * Math.PI * t;
            const residual = kind === "balanced" ? 1 : ratio;
            const newTone =
              Math.sin(p * target) +
              0.35 * Math.sin(2 * p * target + 0.2) +
              0.13 * Math.sin(3 * p * target);
            return (
              0.085 *
                Math.exp(-t * 3) *
                (kind === "bass"
                  ? Math.sin(98 * p) + 0.45 * Math.sin(98 * p * 4)
                  : newTone + residual * Math.sin(p * notes[0] + 0.5)) +
              0.0009 * random()
            );
          },
        );
        let visible = false,
          good = false;
        for (let ms = 0; ms < 620; ms += 32) {
          const i = Math.floor((ms * rate) / 1000);
          const s = detect(audio.subarray(i, i + size), rate, notes);
          const frame = tracker.push(s, notes, null, 5, ms);
          if (frame.reading) {
            visible = true;
            if (frame.reading.index === 1) {
              good = true;
              disp.push(Math.abs(1200 * Math.log2(s.hz / target)));
            } else wrong++;
          }
          if (frame.hit) hits++;
        }
        seen += +visible;
        correct += +good;
      }
  assert.equal(wrong, 0);
  assert.equal(hits, kind === "ring" ? 36 : 0);
  if (kind === "ring" || kind === "sharp") {
    assert.ok(correct >= 32);
    assert.ok(Math.max(...disp) < 1);
  } else assert.equal(seen, 0);
  console.log(kind, { seen, correct, hits, wrong, worst: Math.max(...disp) });
}
