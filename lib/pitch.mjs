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
  return detect(x, rate)?.hz ?? null;
}
/** @param {Float32Array} input @param {number} rate @param {number[] | null} notes */
export function detect(input, rate, notes = null) {
  // Smooth high-frequency chatter before looking for the period minimum.
  // A short window keeps the harmonics and avoids biased estimates on low E.
  const width = Math.max(3, Math.round(rate / 6500));
  const x = new Float32Array(input.length - width + 1);
  let rolling = 0;
  for (let i = 0; i < input.length; i++) {
    rolling += input[i];
    if (i >= width) rolling -= input[i - width];
    if (i >= width - 1) x[i - width + 1] = rolling / width;
  }
  const max = Math.ceil(rate / 62),
    size = x.length - max;
  let power = 0;
  for (let i = 0; i < size; i++) power += x[i] ** 2;
  if (power / size < 0.000001) return null;
  const d = new Float64Array(max + 1);
  let total = 0;
  for (let lag = 1; lag <= max; lag++) {
    let sum = 0;
    for (let i = 0; i < size; i++) sum += (x[i] - x[i + lag]) ** 2;
    total += sum;
    d[lag] = (sum * lag) / (total || 1);
    const j = lag - 1;
    if (j > 1 && d[j] < 0.1 && d[j] < d[j - 1] && d[j] <= d[lag]) {
      // Reject high frequencies instead of accepting a later
      // multiple of their period. Check the entire frame, including the attack.
      if (j <= rate / 850) return null;
      let cross = 0,
        energy = 0;
      for (let i = 0; i < x.length - j; i++) {
        const a = x[i],
          b = x[i + j];
        cross += a * b;
        energy += a * a + b * b;
      }
      const confidence = Math.min(1 - d[j], (2 * cross) / energy);
      if (!(confidence >= 0.9)) return null;
      // A wider parabolic fit on bass strings resists spurious nearby minima.
      let period =
        j + (0.5 * (d[j - 1] - d[lag])) / (d[j - 1] - 2 * d[j] + d[lag]);
      if (j > rate / 210) {
        const radius = Math.round(j * 0.019);
        const span = x.length - j - radius;
        // Compare one-millisecond changes to attenuate slow handling rumble.
        const shift = Math.round(rate / 1000);
        const difference = (offset) => {
          let sum = 0;
          for (let i = shift; i < span; i++) {
            const a = x[i] - x[i - shift],
              b = x[i + offset] - x[i + offset - shift];
            sum += (a - b) ** 2;
          }
          return sum;
        };
        const left = difference(j - radius),
          mid = difference(j),
          right = difference(j + radius);
        if (mid >= left || mid >= right) return null;
        period = j + (radius * 0.5 * (left - right)) / (left + right - 2 * mid);
      }
      let hz = rate / period;
      if (notes && notes[0] > 250 && hz < 245) {
        hz = resolveOverlap(x, rate, hz) ?? hz;
      }
      return { hz, confidence, power: power / size };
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

// Hann-windowed Goertzel analysis. The supplied scratch buffer is consumed.
function spectrum(x, rate) {
  const n = x.length,
    bin = rate / n;
  const power = (hz) => {
    const coeff = 2 * Math.cos((2 * Math.PI * hz) / rate);
    let a = 0,
      b = 0;
    for (let i = 0; i < n; i++) {
      const c = x[i] + coeff * a - b;
      b = a;
      a = c;
    }
    return Math.max(0, a * a + b * b - coeff * a * b);
  };
  // Hann window, with total energy weighted by the same taper.
  let energy = 0;
  for (let i = 0; i < n; i++) {
    const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n);
    energy += w * x[i] * x[i];
    x[i] *= w;
  }
  const scale = 4 / (n * energy);
  function peak(f, minimum = 0.07) {
    const mid = power(f);
    if (!energy || mid * scale < minimum) return null;
    const left = Math.sqrt(power(f - bin)),
      right = Math.sqrt(power(f + bin));
    const delta = (2 * (right - left)) / (left + right + 2 * Math.sqrt(mid));
    if (Math.abs(delta) > 0.72) return null;
    const hz = f + delta * bin;
    return { hz, fraction: power(hz) * scale };
  }
  return { peak, fraction: (f) => (energy ? power(f) * scale : 0) };
}

// A ringing D4 and a louder G4 repeat together near 98 Hz. Verify a
// dominant partial in the actual frame instead of multiplying the result.
function resolveOverlap(x, rate, base) {
  const { peak, fraction } = spectrum(x, rate);
  if (fraction(base) > 0.025) return null;
  for (let k = 2; k <= 6; k++) {
    const f = base * k;
    if (f < 248 || f > 690 || fraction(f) < 0.43) continue;
    const candidate = peak(f);
    if (candidate && candidate.fraction >= 0.62) return candidate.hz;
  }
  return null;
}

// A quieter decaying string may lose YIN periodicity in room noise.
// Require independent spectral support in the full and newest half windows.
// Only the visual readout uses this estimate, never the confirmation gate.
export function followDecay(buffer, rate, anchor) {
  // Measure energy *at the string frequency*. Broadband room noise
  // must not keep an old peak alive when the string stops.
  const recent = buffer.slice(-Math.min(buffer.length / 2, rate > 60000 ? 4096 : 2048));
  let energy = 0;
  for (const v of recent) energy += v * v;
  const power = energy / recent.length;
  if (power < 1.6e-9) return null;
  const fresh = spectrum(recent, rate);
  const full = spectrum(buffer.slice(), rate);
  // Follow a surviving second or third partial only for an acquired note.
  // The fresh window must contain the same partial, not just the attack.
  for (const harmonic of [1, 2, 3]) {
    const frequency = anchor * harmonic;
    if (frequency > 1000) break;
    const candidate = full.peak(frequency, 0.022);
    if (!candidate || candidate.fraction < (harmonic === 1 ? 0.048 : 0.10)) continue;
    const hz = candidate.hz / harmonic;
    if (Math.abs(1200 * Math.log2(hz / anchor)) > 12) continue;
    const support = fresh.fraction(candidate.hz);
    if (support < 0.035 || support * power < 1.6e-9) continue;
    // A stronger new octave belongs to the attack detector.
    if (harmonic > 1 && candidate.fraction > 0.82 && power > 1e-6) continue;
    return hz;
  }
  return null;
}

// Reject speaker bleed without discarding an entire new pluck.
export function clearOfChirp(frame, rate, hz) {
  const { fraction } = spectrum(frame.slice(), rate);
  return fraction(hz) > 0.1;
}
