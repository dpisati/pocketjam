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
/**
 * @param {Float32Array} input newest analysis window
 * @param {number} rate
 * @param {number[] | null} notes
 * @param {Float32Array} history longer capture ending with the same samples
 */
export function detect(input, rate, notes = null, history = input) {
  // Nothing on a cavaquinho reaches down to mains hum, handling or traffic.
  // The filter needs the samples before the window to settle.
  if (!notes || notes[0] < 250 || history.length < 2 * input.length)
    return period(input, rate, notes, input);
  const clean = bandpass(history, rate);
  // A period below the lowest string is shared by several ringing strings.
  const single = period(clean.subarray(-input.length), rate, notes, input);
  const found =
    single && single.hz > 245
      ? single
      : loudestString(clean.subarray(-2 * input.length), rate, notes);
  if (!found) return null;
  const long = spectrum(history.slice(), rate);
  if (hasSubharmonic(long, found.hz)) return null;
  const fine = refine(long, rate / history.length, found.hz);
  if (!fine) return found;
  // Right after a pluck the capture still holds the sound before it, which
  // drags the partial. Wait until the newest half agrees with the whole.
  const half = history.slice(-history.length / 2);
  const newest = refine(spectrum(half, rate), rate / half.length, found.hz);
  if (!newest || Math.abs(1200 * Math.log2(newest.hz / fine.hz)) > 4)
    return found;
  // Other strings lower the periodicity, not the certainty of a clear partial.
  const sure = fine.share > 0.5 && Math.abs(Math.log2(fine.hz / found.hz)) < 0.01;
  return {
    ...found,
    hz: fine.hz,
    confidence: sure ? Math.max(found.confidence, 0.95) : found.confidence,
  };
}
// The period of a short window swings by up to 10 cents while other strings
// ring along. On a cavaquinho the fundamental drifts as well: it dies away in
// half a second and is pulled by the body. The partials above it stay within a
// cent, so take a weighted median of the first four in the longer capture.
function refine({ peak, fraction }, bin, hz) {
  const partials = [];
  let share = 0;
  for (let n = 1; n <= 4; n++) {
    let best = n * hz,
      level = 0;
    const steps = Math.ceil((best * 0.0085) / (0.75 * bin));
    for (let k = -steps; k <= steps; k++) {
      const f = n * hz + 0.75 * k * bin;
      const v = fraction(f);
      if (v > level) [best, level] = [f, v];
    }
    const found = peak(best, 0.0015);
    if (!found || Math.abs(1200 * Math.log2(found.hz / n / hz)) > 16) continue;
    share += found.fraction;
    partials.push({
      // Steel strings stretch their partials a little. Split the difference with a pure tone.
      hz: found.hz / n / Math.sqrt(1 + 0.00006 * (n * n - 1)),
      weight: (n > 1 ? n * n : 0.3) * Math.sqrt(found.fraction),
    });
  }
  if (!partials.length) return null;
  partials.sort((a, b) => a.hz - b.hz);
  let rest = partials.reduce((sum, p) => sum + p.weight, 0) / 2;
  const middle = partials.find((p) => (rest -= p.weight) <= 0);
  return { hz: (middle ?? partials[0]).hz, share };
}
function period(input, rate, notes, raw) {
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
        hz = resolveOverlap(x, rate, hz, raw) ?? hz;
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
function resolveOverlap(x, rate, base, raw) {
  const { peak, fraction } = spectrum(x, rate);
  // A real bass note is judged before the low end was filtered out.
  if (spectrum(raw.slice(), rate).fraction(base) > 0.025) return null;
  for (let k = 2; k <= 6; k++) {
    const f = base * k;
    if (f < 248 || f > 690 || fraction(f) < 0.43) continue;
    const candidate = peak(f);
    if (candidate && candidate.fraction >= 0.62) return candidate.hz;
  }
  return null;
}

// Fourth-order Butterworth edges around the partials that set the pitch.
// Above them are metronome clicks, pick noise and the stretched upper partials
// of short steel strings, which all pull the period sharp.
function bandpass(input, rate) {
  // Settle on a mirrored lead-in, so the first samples are not a step.
  const lead = Math.min(input.length - 1, Math.round(rate / 100));
  const x = new Float32Array(input.length + lead);
  for (let i = 0; i < lead; i++) x[i] = 2 * input[0] - input[lead - i];
  x.set(input, lead);
  for (const [hz, sign] of [
    [210, -1],
    [1500, 1],
  ])
    for (const q of [0.5412, 1.3066]) {
      const w = (2 * Math.PI * hz) / rate,
        cos = Math.cos(w),
        alpha = Math.sin(w) / (2 * q),
        a0 = 1 + alpha;
      const b = (1 - sign * cos) / 2 / a0,
        a1 = (-2 * cos) / a0,
        a2 = (1 - alpha) / a0;
      let x1 = x[0],
        x2 = x1,
        y1 = sign > 0 ? x1 : 0,
        y2 = y1;
      for (let i = 0; i < x.length; i++) {
        const v = x[i];
        const y = b * (v + 2 * sign * x1 + x2) - a1 * y1 - a2 * y2;
        x2 = x1;
        x1 = v;
        y2 = y1;
        y1 = y;
        x[i] = y;
      }
    }
  return x.subarray(lead);
}
// The partials of a lower instrument must not pass for a cavaquinho string.
function hasSubharmonic({ peak }, hz) {
  for (const k of [2, 3, 4]) {
    const low = hz / k;
    if (low > 240) continue;
    const found = peak(low, 0.025);
    if (!found || Math.abs(found.hz / low - 1) > 0.012) continue;
    // Mains hum may line up with a string that is being tuned.
    const hum = [50, 60].some((m) => {
      const n = Math.round(found.hz / m);
      return Math.abs(found.hz - n * m) < 0.7;
    });
    if (!hum) return true;
  }
  return false;
}

// Open strings left ringing form a chord with no short common period.
// Name the plucked string only when its fundamental clearly leads the rest.
function loudestString(x, rate, notes) {
  let energy = 0;
  for (const v of x) energy += v * v;
  const power = energy / x.length;
  if (power < 0.000001) return null;
  const { peak, fraction } = spectrum(x, rate);
  const bin = rate / x.length;
  const levels = notes.map((note) => {
    let best = { hz: note, level: 0 };
    const reach = Math.ceil((note * 0.07) / bin);
    for (let i = -reach; i <= reach; i++) {
      const level = fraction(note + i * bin);
      if (level > best.level) best = { hz: note + i * bin, level };
    }
    return best;
  });
  // Most of D5's band can be the second partial of D4. With a faint
  // fundamental, only the odd partials tell which string it is.
  const own = levels.map(({ hz, level }, i) => {
    const lower = notes.findIndex((v) => Math.abs(notes[i] / v - 2) < 0.01);
    if (lower < 0) return level;
    if (fraction(hz / 2) < 0.25 * level && fraction(1.5 * hz) < 0.08 * level)
      return level;
    const partial = 0.7 * Math.sqrt(levels[lower].level);
    return Math.max(0, Math.sqrt(level) - partial) ** 2;
  });
  const order = levels.map((_, i) => i).sort((a, b) => own[b] - own[a]);
  const top = levels[order[0]];
  if (top.level < 0.3 || own[order[0]] < top.level) return null;
  if (own[order[0]] < 2.5 * own[order[1]]) return null;
  const found = peak(top.hz, 0.3);
  if (!found) return null;
  if (fraction(found.hz / 2) > 0.25 * found.fraction) return null;
  let explained = 0;
  for (const k of [1, 2, 3, 4]) explained += fraction(k * found.hz);
  for (const i of order.slice(1)) explained += levels[i].level;
  if (explained < 0.7) return null;
  return { hz: found.hz, confidence: 0.95, power };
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
  if (anchor > 280) {
    const fine = refine(full, rate / buffer.length, anchor);
    if (!fine || fine.share < 0.05) return null;
    if (Math.abs(1200 * Math.log2(fine.hz / anchor)) > 12) return null;
    const heard = [1, 2, 3, 4].map((n) => fresh.fraction(n * fine.hz));
    const support = Math.max(...heard);
    if (support < 0.035 || support * power < 1.6e-9) return null;
    // A much stronger octave is another open string. Above all of them, it is
    // this one outliving its own fundamental.
    if (fine.hz * 2 < 650 && heard[1] > 0.82 && power > 1e-6) return null;
    return fine.hz;
  }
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
