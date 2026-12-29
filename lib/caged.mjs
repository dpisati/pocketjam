import { chords } from "./chords.mjs";
// Positions from the supplied CAGED sheet. Digits run from string 4 to 1.
const shapes = [
  ["C 2012 2013", "A7 2022 2034", "Dm 3233 2134", "G7 3435 1324"],
  ["A 2222 1111", "F#7 2324 1324", "Bm 4434 2314", "E7 2132 2143"],
  ["G 5435 3214", "E7 6436 3214", "Am 7557 3124", "D7 7577 2134"],
  ["E 2102 2103", "C#7 3103 2103", "F#m 4224 3124", "B7 4244 2134"],
  ["D 4234 3124", "B7 4244 2134", "Em 5455 2134", "A7 5657 1324"],
];
function position(entry) {
  const [symbol, shape, hand] = entry.split(" ");
  const c = chords.find((c) => c.symbol === symbol);
  if (!c) throw Error(symbol);
  const frets = Array.from(String(shape), Number),
    fingers = Array.from(String(hand), Number);
  const intervals = frets.map(
    (f, i) => ([2, 7, 11, 2][i] + f + 12 - c.root) % 12,
  );
  const missing = c.intervals.filter((n) => !intervals.includes(n));
  const pressed = frets.filter(Boolean);
  const score =
    new Set(pressed.map((_, i) => fingers.filter(Boolean)[i])).size * 3 +
    Math.max(...pressed) +
    2 * (Math.max(...pressed) - Math.min(...pressed));
  return { ...c, frets, fingers, missing, score, barre: symbol === "A" };
}
export const caged = shapes
  .map((row) => {
    const items = row.map(position);
    const name = items[0].symbol;
    return {
      items,
      pt: "Quadradinho de " + name,
      en: name + " turnaround",
      style: "CAGED",
      score: items.reduce((n, v) => n + v.score, 0) / 4,
    };
  })
  .sort((a, b) => a.score - b.score);
