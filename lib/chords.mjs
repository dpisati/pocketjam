export const roots = "C C# D Eb E F F# G Ab A Bb B".split(" ");
export const aliases = "B# Db D D# Fb E# Gb G G# A A# Cb".split(" ");
export const solfege = [
  "Dó",
  "Dó sustenido",
  "Ré",
  "Mi bemol",
  "Mi",
  "Fá",
  "Fá sustenido",
  "Sol",
  "Lá bemol",
  "Lá",
  "Si bemol",
  "Si",
];
/** @type {[string,string,string,number[]][]} */
export const families = [
  ["", "maior", "major", [0, 4, 7]],
  ["m", "menor", "minor", [0, 3, 7]],
  ["7", "com sétima", "dominant seventh", [0, 4, 7, 10]],
  ["m7", "menor com sétima", "minor seventh", [0, 3, 7, 10]],
  ["maj7", "com sétima maior", "major seventh", [0, 4, 7, 11]],
  ["6", "com sexta", "sixth", [0, 4, 7, 9]],
  ["m6", "menor com sexta", "minor sixth", [0, 3, 7, 9]],
  ["dim", "diminuto", "diminished", [0, 3, 6]],
  ["dim7", "com sétima diminuta", "diminished seventh", [0, 3, 6, 9]],
  ["m7b5", "meio diminuto", "half-diminished", [0, 3, 6, 10]],
  ["aug", "aumentado", "augmented", [0, 4, 8]],
  ["sus2", "com segunda suspensa", "suspended second", [0, 2, 7]],
  ["sus4", "com quarta suspensa", "suspended fourth", [0, 5, 7]],
  [
    "7sus4",
    "com sétima e quarta suspensa",
    "dominant seventh suspended fourth",
    [0, 5, 7, 10],
  ],
  ["add9", "com nona adicionada", "added ninth", [0, 2, 4, 7]],
  ["9", "com sétima e nona", "dominant ninth", [0, 2, 4, 10]],
  ["m9", "menor com nona", "minor ninth", [0, 2, 3, 10]],
  ["maj9", "com nona e sétima maior", "major ninth", [0, 2, 4, 11]],
  ["7b9", "com sétima e nona menor", "dominant flat ninth", [0, 1, 4, 10]],
  ["6/9", "com sexta e nona", "sixth ninth", [0, 2, 4, 9]],
  ["13", "com sétima e décima terceira", "dominant thirteenth", [0, 4, 9, 10]],
  ["mMaj7", "menor com sétima maior", "minor major seventh", [0, 3, 7, 11]],
];
const open = [2, 7, 11, 2];
/** @returns {{frets:number[],score:number}} */
function shape(root, intervals) {
  const tones = intervals.map((n) => (n + root) % 12);
  let best = null,
    score = Infinity;
  function search(frets, played) {
    const i = frets.length;
    if (i === 4) {
      if (!tones.every((n) => played.includes(n))) return;
      const pressed = frets.filter(Boolean),
        high = Math.max(0, ...pressed),
        low = Math.min(high, ...pressed);
      const cost =
        pressed.length * 3 +
        (high - low) * 2 +
        high +
        (played[0] === root ? 0 : 1);
      if (cost < score) {
        best = frets;
        score = cost;
      }
      return;
    }
    for (let fret = 0; fret <= 15; fret++) {
      const tone = (open[i] + fret) % 12;
      if (
        !tones.includes(tone) ||
        frets.some((f) => f && fret && Math.abs(f - fret) > 3)
      )
        continue;
      search([...frets, fret], [...played, tone]);
    }
  }
  search([], []);
  if (!best) throw Error(root + " " + intervals);
  return { frets: best, score };
}
export const chords = roots
  .flatMap((letter, root) =>
    families.map(([suffix, pt, en, intervals]) => {
      const { frets, score } = shape(root, intervals);
      return {
        root,
        suffix,
        symbol: letter + suffix,
        pt: solfege[root] + " " + pt,
        en: letter.replace("#", " sharp").replace("b", " flat") + " " + en,
        intervals,
        frets,
        score,
      };
    }),
  )
  .sort((a, b) => a.score - b.score || a.root - b.root);
/** @type {[string,string,string,[number,string][]][]} */
export const loops = [
  [
    "Volta maior",
    "Major turnaround",
    "Pagode",
    [
      [0, ""],
      [9, "m"],
      [2, "m"],
      [7, "7"],
    ],
  ],
  [
    "Quadrado tradicional",
    "Traditional turnaround",
    "Samba · Partido-alto",
    [
      [0, ""],
      [9, "7"],
      [2, "m"],
      [7, "7"],
    ],
  ],
  [
    "Com o quarto grau",
    "Fourth-degree variation",
    "Samba",
    [
      [0, ""],
      [9, "m"],
      [5, ""],
      [7, "7"],
    ],
  ],
  [
    "Preparação em cadeia",
    "Secondary dominants",
    "Partido-alto",
    [
      [0, ""],
      [9, "7"],
      [2, "7"],
      [7, "7"],
    ],
  ],
  [
    "Com sétimas",
    "Seventh chords",
    "Pagode",
    [
      [0, "maj7"],
      [9, "7"],
      [2, "m7"],
      [7, "7"],
    ],
  ],
  [
    "Volta menor",
    "Minor turnaround",
    "Samba",
    [
      [0, "m"],
      [5, "m"],
      [2, "m7b5"],
      [7, "7"],
    ],
  ],
  [
    "Com nona",
    "Ninth variation",
    "Pagode",
    [
      [0, "6"],
      [9, "7b9"],
      [2, "m7"],
      [7, "9"],
    ],
  ],
  [
    "Menor tradicional",
    "Traditional minor",
    "Samba",
    [
      [0, "m"],
      [0, "7"],
      [5, "m"],
      [7, "7"],
    ],
  ],
  [
    "Menor com sétimas",
    "Minor sevenths",
    "Pagode",
    [
      [0, "m7"],
      [0, "7"],
      [5, "m7"],
      [7, "7"],
    ],
  ],
  [
    "Menor com sexta",
    "Minor sixth",
    "Samba",
    [
      [0, "m6"],
      [0, "7"],
      [5, "m6"],
      [7, "7"],
    ],
  ],
  [
    "Menor com nona bemol",
    "Minor with flat ninth",
    "Samba",
    [
      [0, "m"],
      [0, "7b9"],
      [5, "m"],
      [7, "7b9"],
    ],
  ],
  [
    "Menor com preparação",
    "Minor with secondary dominant",
    "Samba",
    [
      [0, "m"],
      [9, "7"],
      [2, "m7b5"],
      [7, "7"],
    ],
  ],
  [
    "Maior com sexta",
    "Major sixth",
    "Samba",
    [
      [0, "6"],
      [9, "7"],
      [2, "m7"],
      [7, "7"],
    ],
  ],
  [
    "Maior diatônico",
    "Diatonic major",
    "Pagode",
    [
      [0, "maj7"],
      [9, "m7"],
      [2, "m7"],
      [7, "7"],
    ],
  ],
  [
    "Dominantes com nona",
    "Dominant ninths",
    "Partido-alto",
    [
      [0, ""],
      [9, "9"],
      [2, "9"],
      [7, "9"],
    ],
  ],
  [
    "Maior com suspensão",
    "Suspended turnaround",
    "Pagode",
    [
      [0, ""],
      [9, "7"],
      [2, "m"],
      [7, "7sus4"],
    ],
  ],
];
export function sequences(key) {
  return loops
    .map(([pt, en, style, steps]) => {
      const items = steps.map(([offset, suffix]) => {
        const c = chords.find(
          (c) => c.root === (key + offset) % 12 && c.suffix === suffix,
        );
        if (!c) throw Error("Missing shape");
        return c;
      });
      const score = items.reduce((sum, c) => sum + c.score, 0) / 4;
      return { pt, en, style, items, score };
    })
    .sort((a, b) => a.score - b.score);
}
