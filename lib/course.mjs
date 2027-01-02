import { chords, roots } from "./chords.mjs";

// PDF page numbers include the covers. Keep the workbook order, even when
// a later voicing costs fewer fingers than the one before it.
export const course = [];
const byName = new Map(chords.map((c) => [c.symbol, c]));
// Module 1, strings 4 → 1. Keep the book's voicings (including
// omitted chord tones) distinct from alternative positions in CAGED.
const positions = {
  C: "2012 2013",
  A7: "2022 2034",
  Dm: "3233 2134",
  G7: "3003 2003",
  D: "4234 3124",
  B7: "4244 2134",
  Em: "2002 2003",
  E: "2102 2103",
  "C#7": "3423 2413",
  "F#m": "4224 3124",
  F: "3213 3214",
  D7: "4214 3214",
  Gm: "5335 3124",
  C7: "2312 2413",
  G: "5435 3214",
  E7: "2132 2143",
  Am: "2212 2314",
  A: "2222 1111",
  "F#7": "2324 1324",
  Bm: "4434 2314",
  B: "4444 1111",
  Ab7: "4546 1324",
  "C#m": "6656 2314",
  Cm: "5545 2314",
  Fm: "3113 3124",
  F7: "1213 1324",
  Bbm: "3323 2314",
};
function position(symbol) {
  const chord = byName.get(symbol);
  if (!chord) throw Error(symbol);
  const entry = positions[symbol];
  if (!entry) return chord;
  const [frets, fingers] = entry.split(" ").map((s) => Array.from(s, Number));
  const notes = frets.map(
    (f, i) => ([2, 7, 11, 2][i] + f + 12 - chord.root) % 12,
  );
  return {
    ...chord,
    frets,
    fingers,
    missing: chord.intervals.filter((n) => !notes.includes(n)),
  };
}
function add(module, page, key, pt, en, names, grade) {
  const shapes = names
    .split(" ")
    .map((name) =>
      name === "G7" && !(module === 1 && page === 25)
        ? {
            ...byName.get("G7"),
            frets: [3, 4, 3, 5],
            fingers: [1, 3, 2, 4],
            missing: [],
          }
        : position(name),
    );
  course.push({
    pt: key + " · " + pt,
    en: key + " · " + en,
    style: "M" + module + " · p. " + page,
    score: course.length,
    items: shapes,
    grade,
  });
}
const keys = ["C", "D", "E", "F", "G", "A", "B"];
const at = (key, n) => roots[(roots.indexOf(key) + n) % 12];
for (const [i, k] of keys.entries()) {
  const v = at(k, 7) + "7";
  add(
    1,
    [25, 26, 27, 28, 28, 31, 31][i],
    k,
    "Maior",
    "Major",
    k + " " + at(k, 9) + "7 " + at(k, 2) + "m " + v,
    i < 2 ? 0 : 1,
  );
}
for (const [i, k] of keys.entries()) {
  add(
    1,
    [34, 34, 35, 35, 36, 36, 37][i],
    k + "m",
    "Menor",
    "Minor",
    k + "m " + k + "7 " + at(k, 5) + "m " + at(k, 7) + "7",
    1,
  );
}
for (const [i, k] of keys.entries()) {
  const p = [8, 11, 16, 19, 22, 24, 27][i];
  const n = (d) => at(k, d);
  const parts = [
    [k, n(9) + "7", n(2) + "m", n(7) + "7"],
    [n(7) + "m", k + "7", n(5), n(5) + "m"],
    [n(4) + "m", n(9) + "7", n(2) + "m", n(7) + "7"],
    [k + "m", k + "7", n(5) + "m", n(10) + "7"],
    [n(3), n(8), n(7) + "7"],
  ];
  for (const [j, part] of parts.entries()) {
    const pos = j < 3 ? j + 1 + "/3" : j - 2 + "/2";
    // First row printed on the following page for each key.
    const page = p + Number(j >= [4, 1, 1, 2, 4, 1, 1][i]);
    add(
      2,
      page,
      k + (j < 3 ? "" : "m"),
      "Subida " + pos,
      "Ascent " + pos,
      part.join(" "),
      1,
    );
  }
}
for (const [i, k] of keys.entries()) {
  add(
    3,
    [10, 11, 11, 11, 11, 12, 12][i],
    k,
    "Sétima maior",
    "Major seventh",
    k + "maj7 " + at(k, 9) + "7 " + at(k, 2) + "m7 " + at(k, 7) + "7",
    2,
  );
}
for (const [i, k] of keys.entries()) {
  add(
    3,
    [13, 13, 14, 14, 14, 14, 15][i],
    k,
    "Sexta e nona",
    "Sixth and ninth",
    k + "6/9 " + at(k, 9) + "7 " + at(k, 2) + "m " + at(k, 7) + "9",
    2,
  );
}
for (const [i, k] of keys.entries()) {
  const page = [16, 16, 17, 18, 19, 19, 20][i];
  add(
    3,
    page,
    k + "m",
    "Menor 1/2",
    "Minor 1/2",
    k + "m " + k + "7 " + at(k, 5) + "m " + at(k, 10) + "7",
    2,
  );
  add(
    3,
    page,
    k + "m",
    "Meio diminuto 2/2",
    "Half diminished 2/2",
    at(k, 3) + " " + at(k, 8) + " " + at(k, 2) + "m7b5 " + at(k, 7) + "7",
    2,
  );
}
for (const [i, k] of keys.entries()) {
  add(
    3,
    i < 4 ? 21 : 22,
    k,
    "Quinta aumentada",
    "Augmented fifth",
    k + " " + k + "aug " + k + "6",
    2,
  );
}
for (const [i, k] of keys.entries()) {
  add(
    3,
    i < 2 ? 23 : i < 6 ? 24 : 25,
    k,
    "Preparação",
    "Preparation",
    k + " " + at(k, 7) + "13",
    3,
  );
}
add(
  4,
  16,
  "C",
  "Funções harmônicas",
  "Harmonic functions",
  "Cmaj7 Fmaj7 G7",
  3,
);
export const order = [
  ...new Set(course.flatMap((r) => r.items.map((c) => c.symbol))),
];
export const courseShapes = new Map();
for (const row of course)
  for (const c of row.items)
    if (!courseShapes.has(c.symbol)) courseShapes.set(c.symbol, c);
