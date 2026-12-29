export const artists = [
  [
    "Zeca Pagodinho",
    "zeca-pagodinho/2722877",
    "Maneiras",
    "Deixa a Vida Me Levar",
    "Judia de Mim",
    "Verdade",
  ],
  [
    "Martinho da Vila",
    "martinho-da-vila/3735794",
    "Disritmia",
    "Casa de Bamba",
    "Canta Canta, Minha Gente",
    "Devagar, Devagarinho",
  ],
  [
    "Seu Jorge",
    "seu-jorge/25510927",
    "Amiga da Minha Mulher",
    "Burguesinha",
    "Mina do Condomínio",
  ],
  [
    "Mart’nália",
    "martn%C3%A1lia/206028985",
    "Cabide",
    "O Preço do Amor",
    "Namora Comigo",
    "Depois Cura",
  ],
  [
    "Fundo de Quintal",
    "fundo-de-quintal/253079488",
    "O Show Tem Que Continuar",
    "A Batucada dos Nossos Tantãs",
    "Eu Não Quero Mais",
    "Do Fundo do Nosso Quintal",
  ],
  [
    "Cartola",
    "cartola/26496483",
    "Preciso Me Encontrar",
    "O Mundo É um Moinho",
    "Alvorada",
    "As Rosas Não Falam",
  ],
];
const chord =
  /^([A-G][#b♭♯]?)(?:(?:maj|min|dim|aug|sus|add|m|M|°|º|ø|Δ|[+\-()\d#b♭♯])*)(?:\/[A-G][#b♭♯]?|\/\d+)?$/;
export function simplify(symbol) {
  if (!chord.test(symbol)) return symbol;
  const [name, bass] = symbol.split("/");
  const root = name.match(/^[A-G][#b♭♯]?/)[0];
  const tail = name.slice(root.length);
  const quality = /dim|°|º|ø|m7\(?b5/.test(tail)
    ? "dim"
    : /aug|\+5|#5/.test(tail)
      ? "aug"
      : /sus2/.test(tail)
        ? "sus2"
        : /sus|^4/.test(tail)
          ? "sus4"
          : /^m(?!aj)/.test(tail)
            ? "m"
            : "";
  return root + quality + (bass && /^[A-G]/.test(bass) ? "/" + bass : "");
}
function chordLine(line) {
  const tokens = [...line.matchAll(/\S+/g)];
  return tokens.length && tokens.every((m) => chord.test(m[0])) ? tokens : null;
}
// Each cell keeps its chord and lyric fragment together across line wraps.
export function parseChart(input) {
  const lines = input.replaceAll("\r", "").replaceAll("\t", "    ").split("\n");
  const result = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i],
      above = chordLine(line);
    const marks = new Map();
    let words = "";
    if (above) {
      for (const m of above) marks.set(m.index, m[0]);
      const next = lines[i + 1];
      if (next && !chordLine(next) && !next.includes("[")) {
        words = next;
        i++;
      }
    } else {
      let start = 0;
      for (const match of line.matchAll(/\[([^\]]+)\]/g)) {
        if (!chord.test(match[1])) continue;
        words += line.slice(start, match.index);
        if (marks.has(words.length)) words += " ";
        marks.set(words.length, match[1]);
        start = match.index + match[0].length;
      }
      words += line.slice(start);
    }
    const ends = [
      ...new Set([
        0,
        ...marks.keys(),
        ...[...words.matchAll(/\S+/g)].map((m) => m.index),
      ]),
    ].sort((a, b) => a - b);
    result.push(
      ends.map((at, j) => ({
        symbol: marks.get(at) || "",
        text: words.slice(at, ends[j + 1]),
      })),
    );
  }
  return result;
}
