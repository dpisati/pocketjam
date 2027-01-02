import { chords, roots, aliases } from "./chords.mjs";
import { courseShapes } from "./course.mjs";
const names = {
  "7/9-": "7b9",
  "7+": "maj7",
  "7M": "maj7",
  "7/9": "9",
  "7/13": "13",
  "7/4": "7sus4",
  "7/11": "7sus4",
  "5+": "aug",
  º: "dim7",
  "°": "dim7",
  "m5-/7": "m7b5",
  "m7/5-": "m7b5",
  "m7(b5)": "m7b5",
};
const byName = new Map(chords.map((c) => [c.symbol, c]));
export function songChord(symbol) {
  if (symbol === "G7/13-")
    return {
      ...byName.get("G7"),
      symbol,
      pt: "Sol com sétima e décima terceira menor",
      en: "G seventh flat thirteenth",
      frets: [1, 0, 0, 3],
      intervals: [0, 4, 8, 10],
    };
  const match = /^([A-G][#b]?)(.*)$/.exec(
    symbol
      .replaceAll("♭", "b")
      .replaceAll("♯", "#")
      .replace(/\)+$/g, (s) => (symbol.includes("(") ? s : "")),
  );
  if (!match) return;
  const [, note, tail] = match;
  const root = roots.includes(note) ? note : roots[aliases.indexOf(note)];
  const name = root + (names[tail] ?? tail);
  return courseShapes.get(name) ?? byName.get(name);
}
