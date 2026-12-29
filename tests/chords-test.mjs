import test from "node:test";
import assert from "node:assert/strict";
import { chords, sequences } from "../lib/chords.mjs";
test("240 posições em D4 G4 B4 D5", () => {
  assert.equal(new Set(chords.map((c) => c.symbol)).size, 240);
  for (const c of chords) {
    const sound = c.frets.map(
      (f, i) => ([62, 67, 71, 74][i] + f - c.root + 12) % 12,
    );
    assert.deepEqual(new Set(sound), new Set(c.intervals));
    const fingers = c.frets.filter(Boolean);
    assert.ok(
      fingers.length <= 4 && Math.max(...fingers) - Math.min(...fingers) <= 3,
    );
    assert.ok(c.frets.every((n) => Number.isInteger(n) && n >= 0 && n <= 15));
  }
});
test("192 sequências ordenadas", () => {
  for (let i = 0; i < 12; i++) {
    const rows = sequences(i);
    assert.equal(rows.length, 16);
    assert.equal(
      new Set(rows.map((r) => r.items.map((c) => c.symbol).join(" "))).size,
      16,
    );
    rows.forEach((r, j) => {
      assert.ok(!j || rows[j - 1].score <= r.score);
      assert.ok(
        r.items.length === 4 && r.items.every((c) => chords.includes(c)),
      );
    });
  }
});
import { caged } from "../lib/caged.mjs";
test("CAGED: posições, dedos e notas omitidas", () => {
  assert.equal(caged.length, 5);
  for (const row of caged) {
    const root = row.items[0].root;
    assert.deepEqual(
      row.items.map((c) => (12 + c.root - root) % 12),
      [0, 9, 2, 7],
    );
    for (const c of row.items) {
      const tones = c.frets.map(
        (f, i) => ([62, 67, 71, 74][i] + f - c.root + 12) % 12,
      );
      assert.ok(
        tones.every((n) => c.intervals.includes(n)),
        c.symbol,
      );
      assert.ok(
        c.missing.every((n) => [0, 7].includes(n)) && c.missing.length <= 1,
      );
      assert.ok(
        c.fingers.every((f, i) => f >= 0 && f <= 4 && !!f === !!c.frets[i]),
      );
    }
  }
});
import { starters } from "../lib/levels.mjs";
import { parseChart, simplify } from "../lib/songs.mjs";
test("Posições introdutórias sem pestana", () => {
  for (const row of starters)
    for (const c of row.items) {
      assert.ok(Math.max(...c.frets) <= 4);
      const notes = c.frets.map(
        (f, i) => ([62, 67, 71, 74][i] + f - c.root + 12) % 12,
      );
      assert.ok(notes.every((n) => c.intervals.includes(n)));
      assert.ok(
        c.intervals.every((n) => notes.includes(n) || c.missing?.includes(n)),
      );
    }
});
test("Cifras locais, extensões e inversões", () => {
  assert.equal(simplify("Cmaj7/E"), "C/E");
  assert.equal(simplify("Dm9"), "Dm");
  assert.equal(simplify("Bm7(b5)"), "Bdim");
  assert.deepEqual(
    parseChart("[G7]Um [D9]dois")[0].map((c) => c.symbol),
    ["G7", "D9"],
  );
});
