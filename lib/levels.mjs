import { order } from "./course.mjs";
import { chords } from "./chords.mjs";
export const levels = [
  ["Iniciante", "Beginner"],
  ["Moderado", "Moderate"],
  ["Avançado", "Advanced"],
  ["Profissional", "Professional"],
];
export const first = order.slice(0, order.indexOf("Am") + 1);
export function grade(c) {
  if (first.includes(c.symbol)) return first.indexOf(c.symbol) < 7 ? 0 : 1;
  const reach = Math.max(...c.frets);
  if (
    reach <= 3 &&
    c.frets.includes(0) &&
    ["", "m", "7", "6", "m7", "sus2", "sus4"].includes(c.suffix)
  )
    return 0;
  return c.score <= 18 && reach <= 6 ? 1 : c.score <= 23 ? 2 : 3;
}
export const starters = [
  [
    "Quadradinho de Sol",
    "G turnaround · classic",
    "G E7 Am D7",
    "Comece com todas as cordas soltas. De Am para D7, mantenha os dois dedos nas cordas centrais.",
    "Start with all strings open. Keep both middle strings held from Am to D7.",
  ],
  [
    "Quadradinho de Ré",
    "D turnaround · classic",
    "D B7 Em A7",
    "De D para B7, mantenha a terceira corda na casa 2 e a primeira na casa 4. O A7 omite a fundamental.",
    "From D to B7 hold string 3 at fret 2 and string 1 at fret 4. A7 omits the root.",
  ],

  [
    "Sol com quarto grau",
    "G with the fourth degree",
    "G Em C D7",
    "De Em para C, mantenha as duas cordas de fora na casa 2 e acrescente o indicador na segunda corda.",
    "From Em to C, hold both outer strings at fret 2 and add your index finger on string 2.",
  ],
  [
    "Volta em Sol",
    "G turnaround",
    "G Em Am D7",
    "De Am para D7, mantenha a terceira corda na casa 2 e a segunda na casa 1.",
    "From Am to D7, keep string 3 at fret 2 and string 2 at fret 1.",
  ],
  [
    "Quadradinho de Dó",
    "C with open strings",
    "C A7 Dm G7",
    "De C para A7, mantenha as duas pontas na casa 2. O A7 simplificado omite a fundamental.",
    "From C to A7, keep the outer strings at fret 2. This A7 omits the root.",
  ],
  [
    "Quadradinho de Lá menor",
    "A minor turnaround",
    "Am A7 Dm E7",
    "De Am para A7, mantenha as duas cordas externas na segunda casa. Este A7 não tem a fundamental.",
    "Hold the outer strings at fret 2 from Am to A7. This A7 omits the root.",
  ],
  [
    "Quadradinho de Mi menor",
    "E minor turnaround",
    "Em E7 Am B7",
    "De Em para E7, mantenha a quarta corda na segunda casa e solte a primeira.",
    "From Em to E7 keep string 4 on fret 2 and release string 1.",
  ],
].map(([pt, en, names, tip, hint], i) => ({
  pt,
  en,
  tip,
  hint,
  score: i,
  style: "Samba",
  items: names.split(" ").map((symbol) => {
    const c = chords.find((c) => c.symbol === symbol);
    if (!c) throw Error(symbol);
    if (symbol === "D")
      return { ...c, frets: [0, 2, 3, 4], fingers: [0, 1, 2, 3], missing: [] };
    return symbol === "A7"
      ? { ...c, frets: [2, 0, 2, 2], fingers: [2, 0, 3, 4], missing: [0] }
      : c;
  }),
}));
