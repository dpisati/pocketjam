import test from "node:test";
import assert from "node:assert/strict";
import { chords, sequences } from "../lib/chords.mjs";
test("264 posições em D4 G4 B4 D5", () => {
  assert.equal(new Set(chords.map((c) => c.symbol)).size, 264);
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

import { course } from "../lib/course.mjs";
import { readFileSync } from "node:fs";
test("Trilha das apostilas em ordem, com digitações válidas", () => {
  assert.equal(course.length, 92);
  assert.deepEqual(course[0].items[3].frets, [3, 0, 0, 3]);
  assert.deepEqual(course[0].items[3].fingers, [2, 0, 0, 3]);
  assert.equal(new Set(course.map((r) => r.pt)).size, course.length);
  assert.deepEqual(
    course.slice(0, 14).map((r) => r.items[0].symbol),
    "C D E F G A B Cm Dm Em Fm Gm Am Bm".split(" "),
  );
  for (const [i, r] of course.entries()) {
    assert.ok(!i || course[i - 1].grade <= r.grade);
    assert.ok(r.items.length >= 2 && r.items.length <= 4);
    for (const c of r.items) {
      const notes = c.frets.map(
        (f, i) => ([2, 7, 11, 2][i] + f + 12 - c.root) % 12,
      );
      assert.deepEqual(
        new Set([...notes, ...(c.missing ?? [])]),
        new Set(c.intervals),
      );
      if (c.fingers)
        assert.ok(
          c.fingers.every((n, j) => !!n === !!c.frets[j] && n >= 0 && n <= 4),
        );
    }
  }
});
test("Páginas e cifras das apostilas", () => {
  const entries = JSON.parse(
    readFileSync(new URL("../lib/apostilas.json", import.meta.url), "utf8"),
  );
  assert.deepEqual(
    ["7", "6", "5", "4", "3"].map(
      (b) => entries.filter((c) => c.book === b).length,
    ),
    [40, 30, 10, 1, 2],
  );
  const pages = entries.flatMap((c) => c.pages);
  assert.equal(new Set(pages).size, 107);
  assert.doesNotMatch(JSON.stringify(entries), /Licensed to|@/i);
  for (const page of pages)
    assert.equal(
      readFileSync(
        new URL("../public/cifras/" + page + ".webp", import.meta.url),
      ).toString("ascii", 8, 12),
      "WEBP",
    );
  for (const c of entries)
    if (c.chart)
      assert.ok(
        parseChart(c.chart)
          .flat()
          .some((cell) => cell.symbol),
        c.title,
      );
});

import { songChord } from "../lib/song-chord.mjs";
test("Todos os acordes impressos abrem diagramas válidos", () => {
  const pages = JSON.parse(
    readFileSync(new URL("../lib/positions.json", import.meta.url), "utf8"),
  );
  assert.equal(Object.keys(pages).length, 107);
  for (const hits of Object.values(pages)) {
    assert.ok(hits.length);
    for (const [name, x, y] of hits) {
      const c = songChord(name);
      assert.ok(c, name);
      assert.ok(x >= 0 && x <= 100 && y >= 0 && y <= 100);
      assert.ok(
        c.frets.every((f, i) =>
          c.intervals.includes(([2, 7, 11, 2][i] + f + 12 - c.root) % 12),
        ),
        name,
      );
    }
  }
});

test("Variações da mesma cifra e quebras de linha da apostila", () => {
  const positions = (i) => course[i].items.map((c) => c.frets.join(""));
  assert.deepEqual(positions(14), ["2012", "2022", "3233", "3435"]);
  assert.deepEqual(positions(22), ["3233", "4214", "5335", "5355"]);
  assert.deepEqual(positions(32), ["3113", "1213", "3323", "5325"]);
  assert.deepEqual(positions(41), ["2122", "2324", "4434", "2132"]);
  assert.deepEqual(positions(49), ["5559", "2022", "3210", "3435"]);
  assert.deepEqual(positions(66), ["3213", "3333", "2335", "5657"]);
});
