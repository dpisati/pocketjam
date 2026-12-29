import { detect } from "../lib/pitch.mjs";
import { createTracker } from "../lib/tracker.mjs";
import { instruments } from "../lib/tuning.mjs";
import assert from "node:assert/strict";

let seed = 911;
const noise = () => (2 * (seed = (seed * 16807) % 2147483647)) / 2147483647 - 1;
const scores = {};
for (const rate of [44100, 48000, 96000]) {
  const size = rate > 60000 ? 4096 : 2048;
  for (const { notes } of instruments)
    for (const [index, hz] of notes.entries()) {
      for (const kind of [
        "short",
        "soft",
        "wobble",
        "second",
        "drop",
        "repeat",
        "approach",
        "sharp",
        "sweep",
        "room",
      ]) {
        const audio = new Float32Array(rate);
        let phase = 0,
          low = 0;
        for (let i = 0; i < rate; i++) {
          const t = i / rate,
            u = kind === "repeat" ? t % 0.33 : t;
          const cents =
            (kind === "sweep"
              ? 80 * t - 32
              : kind === "sharp"
                ? 10
                : kind === "approach"
                  ? -Math.max(0, 30 - 90 * t)
                  : 0) +
            7 * Math.exp(-u / 0.045) +
            (kind === "wobble" ? 3 : 1.2) * Math.sin(31 * t);
          phase += (2 * Math.PI * hz * 2 ** (cents / 1200)) / rate;
          const peak =
            kind === "soft" ? 0.016 : kind === "wobble" ? 0.21 : 0.065;
          const level =
            peak *
            Math.min(1, u / 0.004) *
            Math.exp(
              -u /
                (kind === "short" || kind === "repeat"
                  ? 0.105
                  : kind === "soft"
                    ? 0.158
                    : 0.23),
            );
          const partial =
            (kind === "second" ? 0.19 : 1) * Math.sin(phase) +
            (kind === "second" ? 1 : 0.62) *
              Math.sin(phase * 2.00015 + 0.6) *
              Math.exp(-u * 0.9) +
            0.12 * Math.sin(phase * 3.0007) * Math.exp(-3 * u);
          low = 0.94 * low + 0.06 * noise();
          audio[i] =
            (kind === "room" ? 0 : level * partial) +
            (kind === "room" ? 0.035 : 0.00085) *
              (noise() + low + 0.38 * Math.sin(377 * t));
        }
        const s = (scores[kind] ??= { seen: 0, hit: 0, wrong: 0, delay: [] });
        const tracker = createTracker();
        let seen = false,
          hit = false,
          wrong = false;
        for (let ms = 0; ms <= 928; ms += 32) {
          const i = Math.round((rate * ms) / 1000);
          const frame =
            kind === "drop" && ms === 192
              ? null
              : detect(audio.subarray(i, i + size), rate, notes);
          const state = tracker.push(frame, notes, null, 5, ms);
          if (state.reading) {
            seen = true;
            if (state.reading.index !== index) wrong = true;
          }
          if (state.hit) {
            assert.ok(!hit);
            hit = true;
            s.delay.push(ms + Math.round((size * 1000) / rate));
          }
        }
        s.seen += +seen;
        s.hit += +hit;
        s.wrong += +wrong;
      }
    }
}
for (const [key, s] of Object.entries(scores)) {
  console.log(
    key,
    s.seen,
    s.hit,
    s.wrong,
    s.delay.sort((a, b) => a - b)[Math.floor(s.hit / 2)],
  );
}

for (const [key, s] of Object.entries(scores)) {
  assert.equal(s.wrong, 0, key);
  assert.equal(s.hit, ["room", "sweep", "sharp"].includes(key) ? 0 : 30, key);
}
assert.equal(scores.room.seen, 0);
