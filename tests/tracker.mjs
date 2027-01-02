import test from "node:test";
import assert from "node:assert/strict";
import { followDecay, clearOfChirp, detect } from "../lib/pitch.mjs";
import { createTracker } from "../lib/tracker.mjs";
import { instruments } from "../lib/tuning.mjs";

let seed = 901;
const random = () =>
  (2 * (seed = (seed * 16807) % 2147483647)) / 2147483647 - 1;
const rate = 48000,
  step = 1536,
  size = 2048;

test("cloth friction, rubbing bursts and short resonances", () => {
  // Using the same seed and windows, 530059b returned pitches in 110/120
  // trials (532 of 1,800 frames). Reject them before updating the dial.
  let total = 0;
  for (const { notes } of instruments)
    for (let k = 0; k < 60; k++) {
      const tracker = createTracker();
      const f = notes[k % notes.length] * (1 + 0.03 * random());
      const duration = 0.045 + (0.045 * (k % 6)) / 5;
      let low = 0,
        high = 0,
        slow = 0;
      const audio = Float32Array.from({ length: step * 14 + size }, (_, i) => {
        const t = i / rate,
          noise = random();
        low = 0.91 * low + 0.09 * noise;
        slow = 0.986 * slow + 0.014 * random();
        const scrape = noise - high;
        high = noise;
        const envelope = Math.max(0, Math.sin(2 * Math.PI * 7 * t)) ** 4;
        let y =
          0.08 * slow + 0.015 * low + envelope * (0.048 * low + 0.012 * scrape);
        for (const at of [0.075, 0.265]) {
          const u = t - at;
          if (u >= 0 && u < duration) {
            const phase = 2 * Math.PI * (f * u + 15 * random() * 0.0001);
            y +=
              Math.sin((Math.PI * u) / duration) ** 0.55 *
              (0.125 * Math.sin(phase) +
                0.018 * low +
                0.04 * Math.sin(phase * 2));
          }
        }
        return y;
      });
      for (let i = 0; i < 15; i++) {
        const x = audio.subarray(i * step, i * step + size);
        const event = tracker.push(
          detect(x, rate, notes),
          notes,
          null,
          5,
          i * 32,
        );
        assert.equal(event.reading, null);
        assert.equal(event.hit, false);
      }
      total++;
    }
  assert.equal(total, 120);
});

test("weak decaying plucks with strong second harmonic and mixed noise", () => {
  let confirmed = 0;
  for (const { notes } of instruments)
    for (const [index, hz] of notes.entries()) {
      const tracker = createTracker();
      const audio = Float32Array.from({ length: step * 34 + size }, (_, i) => {
        const t = i / rate,
          a = 2 * Math.PI * hz * t;
        const env = Math.min(1, t / 0.005) * Math.exp(-t * 2.3);
        return (
          env *
            (0.021 * Math.sin(a) +
              0.029 * Math.sin(2.00008 * a) +
              0.008 * Math.sin(3.0003 * a)) +
          0.0009 * random() +
          0.0006 * Math.sin(2 * Math.PI * 60 * t) +
          0.035 * random() * Math.exp(-t * 330)
        );
      });
      let hit = 0,
        first = null;
      for (let i = 0; i <= 34; i++) {
        const frame = detect(
          audio.subarray(i * step, i * step + size),
          rate,
          notes,
        );
        const state = tracker.push(frame, notes, null, 5, i * 32);
        if (state.reading) {
          first ??= i * 32;
          assert.equal(state.reading.index, index);
          assert.ok(Math.abs(state.reading.cents) < 6);
        }
        if (state.hit) {
          assert.ok(i * 32 >= 224);
          hit++;
        }
      }
      assert.ok(first !== null && first <= 192);
      assert.equal(hit, 1, String(hz));
      confirmed++;
    }
  console.log({ confirmed });
});

test("silence, dropped samples, noise, stale timestamps, sweeping and unstable pitch never build a hit", () => {
  const notes = instruments[0].notes;
  const input = (c) => ({ hz: notes[1] * 2 ** (c / 1200), confidence: 0.99 });
  for (const sequence of [
    (i) => (i % 5 < 2 ? null : input(0)),
    (i) => input(i % 2 === 0 ? 4 : -4),
    (i) => input(i * 0.58 - 11),
    (i) => input(i % 7 === 0 ? 9 : 0),
    (i) => ({ hz: notes[1], confidence: 0.92 }),
    (i) => ({ hz: i % 10 < 5 ? notes[0] : notes[1], confidence: 0.99 }),
    (i) => ({ hz: 110, confidence: 0.99 }),
  ]) {
    const t = createTracker();
    for (let i = 0; i < 42; i++)
      assert.equal(t.push(sequence(i), notes, null, 5, 32 * i).hit, false);
  }
  const t = createTracker();
  for (let i = 0; i < 40; i++)
    assert.equal(t.push(input(0), notes, null, 5, 0).hit, false);
  for (let i = 1; i <= 40; i++)
    assert.equal(t.push(input(0), notes, null, 5, i * 100).hit, false);
});
test("hysteresis and new target", () => {
  const t = createTracker(),
    notes = instruments[0].notes;
  let time = 0,
    hits = 0;
  function feed(i, c, n) {
    let state;
    for (let j = 0; j < n; j++) {
      state = t.push(
        { hz: notes[i] * 2 ** (c / 1200), confidence: 0.99 },
        notes,
        null,
        5,
        (time += 32),
      );
      hits += Number(state.hit);
    }
    return state;
  }
  feed(0, 0, 10);
  assert.equal(hits, 0);
  feed(0, 0, 10);
  assert.equal(hits, 1);
  assert.ok(feed(0, 6, 8).badge);
  feed(0, 0, 25);
  assert.equal(hits, 1);
  feed(0, 15, 8);
  feed(0, 0, 22);
  assert.equal(hits, 2);
  feed(1, 0, 10);
  assert.equal(hits, 2);
  feed(1, 0, 5);
  assert.equal(hits, 3);
});

test("confirmation stays sample-based at mobile analysis cadences", () => {
  const notes = instruments[0].notes;
  for (const interval of [31, 32, 36, 40, 49]) {
    const tracker = createTracker();
    let first = null,
      hits = 0;
    for (let i = 0; i < 50; i++) {
      const now = interval * i;
      const result = tracker.push(
        { hz: notes[2], confidence: 1 },
        notes,
        null,
        5,
        now,
      );
      if (result.reading) first ??= now;
      if (result.hit) {
        assert.ok(now >= 304);
        assert.ok(now >= 7 * interval);
        hits++;
      }
    }
    assert.equal(hits, 1);
  }
});

test("the first real sample after a speaker guard keeps a sustained check", () => {
  const tracker = createTracker(),
    notes = instruments[0].notes;
  const frame = { hz: notes[0], confidence: 1 };
  for (let i = 0; i <= 10; i++) tracker.push(frame, notes, null, 5, i * 32);
  const resumed = tracker.push(frame, notes, null, 5, 540);
  assert.equal(resumed.badge, "new");
  assert.equal(resumed.hit, false);
  assert.equal(tracker.push(null, notes, null, 5, 760).badge, null);
});

test("a weak string needs fresh spectral support, never just past energy", () => {
  for (const sr of [44100, 48000, 96000])
    for (const { notes } of instruments)
      for (const hz of notes) {
        const n = sr > 60000 ? 8192 : 4096;
        const signal = Float32Array.from(
          { length: n },
          (_, i) =>
            0.00065 * Math.sin((2 * Math.PI * hz * 2 ** (4 / 1200) * i) / sr) +
            0.00011 * random(),
        );
        const found = followDecay(signal, sr, hz);
        assert.ok(found && Math.abs(1200 * Math.log2(found / hz) - 4) < 1.5);
        signal.fill(0, n / 2);
        assert.equal(followDecay(signal, sr, hz), null);
        for (let i = 0; i < n; i++) signal[i] = random() * 0.02;
        assert.equal(followDecay(signal, sr, hz), null);
        for (let i = 0; i < n; i++)
          signal[i] = 0.05 * Math.sin((2 * Math.PI * 1280 * i) / sr);
        assert.equal(clearOfChirp(signal, sr, hz), false);
        assert.equal(followDecay(signal, sr, hz), null);
      }
});

test("far off-pitch automatic guesses need sustained evidence; manual selection responds quickly", () => {
  const { notes } = instruments[0];
  for (const selection of [null, 1]) {
    const t = createTracker();
    let onset = null;
    for (let i = 0; i < 15; i++) {
      const event = t.push(
        { hz: 349.6, confidence: 0.99 },
        notes,
        selection,
        5,
        32 * i,
      );
      assert.equal(event.hit, false);
      if (event.reading) onset ??= 32 * i;
    }
    assert.equal(onset, selection === null ? 224 : 96);
  }
});

test("quiet tails follow peg changes, including when only a partial survives", () => {
  for (const rate of [44100, 48000, 96000]) {
    for (const { notes } of instruments) for (const hz of notes) {
      const n = rate > 60000 ? 16384 : 8192;
      for (const harmonic of [1, 2]) {
        if (hz * harmonic > 1000) continue;
        const target = hz * 2 ** (3 / 1200);
        const buffer = Float32Array.from({length: n}, (_, i) =>
          0.00011 * Math.sin(2 * Math.PI * harmonic * target * i / rate) +
          0.00010 * random());
        const estimate = followDecay(buffer, rate, hz);
        assert.ok(estimate && Math.abs(1200 * Math.log2(estimate / target)) < 2);
        buffer.fill(0, n * 3 / 4);
        assert.equal(followDecay(buffer, rate, hz), null);
      }
    }
  }
});
