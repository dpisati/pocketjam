import { chords, roots } from "./chords.mjs";

// PDF page numbers include the covers. Keep the workbook order, even when
// a later voicing costs fewer fingers than the one before it.
export const course = [];
const byName = new Map(chords.map((c) => [c.symbol, c]));
// Modules 1–3, strings 4 → 1. Keep the book's voicings (including
// omitted chord tones) distinct from alternative positions in CAGED.
const positions = {
  C: "2012 2013",
  A7: "2022 2034",
  Dm: "3233 2134",
  G7: "3435 1324",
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
  Bb7: "3133 2134",
  Eb: "5345 3124",
  Ab: "6546 3214",
  Bb: "3333 1111",
  Abm: "6446 3124",
  Eb7: "5325 3214",
  "C#": "3123 3124",
  Ebm: "4344 2134",
  Cmaj7: "5559 1114",
  Dmaj7: "0224 0113",
  Emaj7: "2101 3102",
  Fmaj7: "3212 4213",
  Gmaj7: "5434 4213",
  Amaj7: "7656 4213",
  Bmaj7: "4344 2134",
  Dm7: "3210 3210",
  Em7: "2000 2000",
  "F#m7": "4222 3111",
  Gm7: "5333 3111",
  Am7: "7555 3111",
  Bm7: "4234 3124",
  "C#m7": "6456 3124",
  "C6/9": "2235 1124",
  "D6/9": "4457 1124",
  "E6/9": "6679 1124",
  "F6/9": "3235 2134",
  "G6/9": "5457 2134",
  "A6/9": "7679 2134",
  "B6/9": "1124 1124",
  G9: "5467 2134",
  A9: "7689 2134",
  B9: "98AB 2134",
  C9: "2335 1234",
  D9: "4557 1234",
  E9: "2134 2134",
  "F#9": "4356 2134",
  Dm7b5: "6533 4311",
  Em7b5: "2335 1234",
  "F#m7b5": "4212 4213",
  Gm7b5: "5323 4213",
  Am7b5: "7545 4213",
  Bm7b5: "3200 2100",
  "C#m7b5": "5422 4311",
  Caug: "2112 3124",
  Daug: "4334 3124",
  Eaug: "6556 3124",
  Faug: "3223 3124",
  Gaug: "5445 3124",
  // M3 p.22: raise the low D string too, avoiding a natural fifth against #5.
  Aaug: "3223 2113",
  Baug: "5445 2113",
  C6: "2212 2314",
  D6: "4434 2314",
  E6: "6656 2314",
  F6: "3233 2134",
  G6: "5455 2134",
  A6: "2224 1113",
  B6: "4446 1113",
  G13: "3455 1234",
  A13: "5677 1234",
  B13: "4246 2134",
  C13: "5357 2134",
  D13: "7579 2134",
  E13: "979B 2134",
  "F#13": "2344 1234",
};
// Alternate positions keyed by workbook, page and tonic.
const variants = {
  "1:25:C": { G7: "3003 2003" },
  "2:12:Dm": { C7: "5355 2134" },
  "2:23:Gm": { D7: "4534 2413" },
  "2:25:A": { "C#m": "2122 2134" },
  "2:28:B": { E: "6456 3124", Em: "5455 2134" },
  "2:28:Bm": { Em: "5455 2134" },
  "3:11:F": { D7: "4534 2413" },
  "3:11:G": { D7: "4534 2413" },
  "3:16:Dm": { C7: "5355 2134", A7: "5657 1324" },
  "3:18:Fm": { Eb7: "5645 2413" },
  "3:19:Gm": { D7: "4534 2413" },
};
function position(symbol, variant) {
  const chord = byName.get(symbol);
  if (!chord) throw Error(symbol);
  const entry = variant?.[symbol] ?? positions[symbol];
  if (!entry) throw Error(symbol);
  const [frets, fingers] = entry
    .split(" ")
    .map((s) => Array.from(s, (digit) => parseInt(digit, 16)));
  const notes = frets.map(
    (f, i) => ([2, 7, 11, 2][i] + f + 12 - chord.root) % 12,
  );
  const intervals =
    notes.includes(7) &&
    !chord.intervals.includes(7) &&
    ["9", "6/9", "13"].includes(chord.suffix)
      ? [...chord.intervals, 7]
      : chord.intervals;
  return {
    ...chord,
    intervals,
    frets,
    fingers,
    missing: intervals.filter((n) => !notes.includes(n)),
  };
}
function add(module, page, key, pt, en, names, grade) {
  const variant = variants[module + ":" + page + ":" + key];
  const shapes = names.split(" ").map((name) => position(name, variant));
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
  // In G minor the last four chords share p. 23.
  if (k === "G") parts[4].unshift(...parts[3].splice(3));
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
