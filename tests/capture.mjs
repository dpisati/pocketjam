import test from "node:test";
import assert from "node:assert/strict";
import { instruments } from "../lib/tuning.mjs";
import { run, synth } from "./tuner-bench.mjs";

const { notes } = instruments[0];
// Hear every string through the same windows the microphone loop uses.
function listen(options, check, strings = [0, 1, 2, 3]) {
  for (const rate of [44100, 48000, 96000])
    for (const index of strings) {
      const x = synth(
        options.bass ?? notes[index],
        notes,
        index,
        rate,
        options,
      );
      check(run(x, rate, notes).out, index, rate);
    }
}
const accurate =
  (within, confirms = true) =>
  (out, index, rate) => {
    const shown = out.filter((f) => f.shown && f.ms > 300);
    const label = `${rate} / string ${index}`;
    assert.ok(shown.length >= 15, label + " stays readable");
    for (const { shown: s } of shown) {
      assert.equal(s.index, index, label);
      assert.ok(Math.abs(s.cents) < within, `${label}: ${s.cents}`);
    }
    assert.ok(!confirms || out.some((f) => f.hit), label + " confirms");
  };
const silent = (out, index, rate) => {
  assert.ok(
    out.every((f) => !f.shown && !f.hit),
    `${rate} / ${index}`,
  );
};

test("mains hum as loud as the string does not hide a cavaquinho", () => {
  listen({ hum: 0.03 }, accurate(4));
});
test("a plucked string is named while the other open strings ring", () => {
  listen({ ring: 0.35 }, accurate(2), [0, 1, 2]);
  // The second partial of a ringing D4 beats against D5: shown, but the
  // confirmation may keep waiting for a steadier pitch.
  listen({ ring: 0.35 }, accurate(4, false), [3]);
});
test("a faint D4 fundamental among ringing strings is not called D5", () => {
  for (const first of [0.1, 0.2, 0.4])
    listen(
      { ring: 0.35, first },
      (out) => assert.ok(out.every((f) => !f.shown || f.shown.index === 0)),
      [0],
    );
});
test("metronome clicks reaching the microphone never jerk the reading", () => {
  // An accented bell used to pull a fading D4 more than 20 cents flat.
  for (let click = 0; click < 6; click++)
    listen({ click, clickLevel: 0.15 }, accurate(4));
});
test("clicks, hum, chords and lower instruments never show a string", () => {
  for (let click = 0; click < 6; click++)
    listen({ pluck: false, click, clickLevel: 0.3 }, silent, [0]);
  listen({ pluck: false, hum: 0.05 }, silent, [0]);
  listen({ ring: 1 }, silent);
  for (const bass of [98, 110, 130, 164.8]) listen({ bass }, silent, [0]);
});
test("the needle stays still while other strings ring along", () => {
  // Short windows used to swing by several cents, and hold back the check.
  listen(
    { ring: 0.15 },
    (out, index, rate) => {
      const label = `${rate} / string ${index}`;
      const cents = out
        .filter((f) => f.shown && f.ms > 300)
        .map((f) => f.shown.cents);
      assert.ok(Math.max(...cents) - Math.min(...cents) < 1, label);
      assert.ok(out.find((f) => f.hit)?.ms < 700, label);
    },
    [0, 1, 2],
  );
});
test("a fading string is not replaced by a quieter one still ringing", () => {
  listen({ ring: 0.15, decay: 4 }, (out, index, rate) => {
    const names = out.filter((f) => f.shown).map((f) => f.shown.index);
    const first = names.indexOf(index);
    assert.ok(first >= 0 && names.slice(first).every((n) => n === index), `${rate} / ${index}: ${names}`);
  });
});
