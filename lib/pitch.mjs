/** @param {number} hz @param {number[]} notes @param {number|null} manual */
export function measure(hz, notes, manual = null) {
  const offsets = notes.map((f) => 1200 * Math.log2(hz / f));
  const index =
    manual ??
    offsets.reduce(
      (a, v, i) => (Math.abs(v) < Math.abs(offsets[a]) ? i : a),
      0,
    );
  return { index, cents: offsets[index], hz };
}
// YIN: cumulative mean normalized difference, first local dip, parabolic refinement.
export function pitch(x, rate) {
  const max = Math.ceil(rate / 62),
    size = x.length - max;
  let power = 0;
  for (let i = 0; i < size; i++) power += x[i] ** 2;
  if (power / size < 0.000008) return null;
  const d = new Float64Array(max + 1);
  let total = 0;
  for (let lag = 1; lag <= max; lag++) {
    let sum = 0;
    for (let i = 0; i < size; i++) sum += (x[i] - x[i + lag]) ** 2;
    total += sum;
    d[lag] = (sum * lag) / (total || 1);
    const j = lag - 1;
    if (j > rate / 850 && d[j] < 0.14 && d[j] < d[j - 1] && d[j] <= d[lag]) {
      return (
        rate /
        (j + (0.5 * (d[j - 1] - d[lag])) / (d[j - 1] - 2 * d[j] + d[lag]))
      );
    }
  }
  return null;
}

export function noteName(hz) {
  const midi = Math.round(69 + 12 * Math.log2(hz / 440));
  return (
    ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"][
      midi % 12
    ] +
    (Math.floor(midi / 12) - 1)
  );
}
