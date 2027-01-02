// Repeatable quality report for the capture pipeline in app/use-tuner.ts.
// node tests/tuner-bench.mjs   (LIB=/other/checkout/lib compares versions)
import { pathToFileURL } from "node:url";
const lib = process.env.LIB
  ? pathToFileURL(process.env.LIB + "/").href
  : new URL("../lib/", import.meta.url).href;
const { detect, measure, followDecay } = await import(lib + "pitch.mjs");
const { createTracker } = await import(lib + "tracker.mjs");
const { createReadout } = await import(lib + "readout.mjs");
const { instruments } = await import(lib + "tuning.mjs");

let seed = 77;
const noise = () => (2 * (seed = (seed * 16807) % 2147483647)) / 2147483647 - 1;

// Same voices as app/rhythm.ts at the accented and normal levels.
export const clicks = [850, 1120, 1350, 240, 1820, 640].map((base, sound) => ({
  base,
  duration: [0.05, 0.035, 0.14, 0.12, 0.018, 0.032][sound],
  sweep: sound === 0 || sound === 3 || sound === 5,
  triangle: sound === 4 || sound === 5,
}));
export function addClicks(x, rate, sound, bpm, level, offset = 0.05) {
  const { base, duration, sweep, triangle } = clicks[sound];
  for (let beat = 0; ; beat++) {
    const at = Math.round((offset + (beat * 60) / bpm) * rate);
    if (at >= x.length) return;
    const accent = beat % 4 === 0;
    const hz = base * (accent ? 1.48 : 1),
      peak = level * (accent ? 1 : 0.62);
    let phase = 0;
    for (let i = 0; i < duration * rate && at + i < x.length; i++) {
      const t = i / rate;
      const f = sweep ? hz * 0.53 ** Math.min(1, t / (duration / 2)) : hz;
      phase += (2 * Math.PI * f) / rate;
      const wave = triangle
        ? (2 / Math.PI) * Math.asin(Math.sin(phase))
        : Math.sin(phase);
      x[at + i] +=
        wave *
        (t < 0.001
          ? (peak * t) / 0.001
          : peak * (0.00001 / peak) ** ((t - 0.001) / (duration - 0.001)));
    }
  }
}
const base = {
  level: 0.05,
  decay: 1.6,
  B: 0.0002,
  first: 1,
  noise: 0.0006,
  hum: 0,
  ring: 0,
  cents: 0,
  click: null,
  clickLevel: 0,
  seconds: 2.2,
  pluck: true,
};
export const scenarios = {
  clean: {},
  sharp20: { cents: 20 },
  flat90: { cents: -90 },
  stiff: { B: 0.0006 },
  weakFundamental: { first: 0.15 },
  missingFundamental: { first: 0.03 },
  quiet: { level: 0.008 },
  quietNoisy: { level: 0.008, noise: 0.0025 },
  noisyRoom: { noise: 0.008 },
  hum: { hum: 0.01 },
  strongHum: { hum: 0.03 },
  shortDecay: { decay: 5 },
  ringing: { ring: 0.15 },
  ringingLoud: { ring: 0.35 },
  ...Object.fromEntries(
    ["Wood", "Digital", "Bell", "Bass", "Stick", "Snap"].map((n, i) => [
      "click" + n,
      { click: i, clickLevel: 0.05 },
    ]),
  ),
  clickWoodLoud: { click: 0, clickLevel: 0.15 },
  clickBassLoud: { click: 3, clickLevel: 0.15 },
};
export function synth(hz, notes, index, rate, options) {
  const o = { ...base, ...options };
  const x = new Float32Array(Math.round(o.seconds * rate));
  const string = (f, level, from, decay) => {
    for (let n = 1; n <= 8 && n * f < 6000; n++) {
      const partial = (n * f * Math.sqrt(1 + o.B * n * n)) / Math.sqrt(1 + o.B);
      const amp =
        level *
        (n === 1 ? o.first : [0, 1, 0.7, 0.42, 0.3, 0.16, 0.1, 0.07, 0.04][n]);
      const phase = noise() * Math.PI;
      for (let i = Math.round(from * rate); i < x.length; i++) {
        const t = i / rate - from;
        x[i] +=
          amp *
          Math.min(1, t / 0.003) *
          Math.exp(-t * decay * (0.7 + 0.3 * n)) *
          Math.sin(2 * Math.PI * partial * t + phase);
      }
    }
  };
  if (o.pluck) string(hz * 2 ** (o.cents / 1200), o.level, 0.12, o.decay);
  if (o.ring)
    notes.forEach((f, i) => i !== index && string(f, o.level * o.ring, 0, 0.8));
  let low = 0;
  for (let i = 0; i < x.length; i++) {
    const a = (2 * Math.PI * 60 * i) / rate;
    low = 0.95 * low + 0.05 * noise();
    x[i] +=
      o.noise * (noise() + low) +
      o.hum * (Math.sin(a) + 0.4 * Math.sin(2 * a) + 0.25 * Math.sin(3 * a));
  }
  if (o.click !== null) addClicks(x, rate, o.click, 132, o.clickLevel);
  return x;
}
// Mirrors the analyser loop: 32 ms ticks over the newest window.
export function run(x, rate, notes, limit = 5) {
  const size = rate > 60000 ? 16384 : 8192;
  const padded = new Float32Array(size + x.length);
  padded.set(x, size);
  const tracker = createTracker(),
    filter = createReadout();
  let anchor = null,
    latest = null,
    lastSignal = -Infinity,
    cpu = 0,
    frames = 0;
  const out = [];
  for (let ms = 32; (ms * rate) / 1000 <= x.length; ms += 32) {
    const end = size + Math.round((ms * rate) / 1000);
    const history = padded.slice(end - size, end);
    const data = history.subarray(-size / 4);
    const began = performance.now();
    const frame = detect(data, rate, notes, history);
    const { reading, hit } = tracker.push(frame, notes, null, limit, ms);
    if (!latest) anchor = null;
    const weak =
      (!reading ||
        (frame &&
          frame.confidence < 0.95 &&
          reading.index === anchor?.index)) &&
      anchor &&
      latest &&
      ms - lastSignal < 205
        ? followDecay(history, rate, anchor.hz)
        : null;
    cpu += performance.now() - began;
    frames++;
    const display = weak ? measure(weak, notes, anchor.index) : reading;
    if (display) {
      latest = filter(display, ms);
      if (
        reading &&
        (!anchor || anchor.index !== reading.index || frame?.confidence >= 0.95)
      )
        anchor = latest;
      if (weak && !reading) anchor = latest;
      lastSignal = ms;
    } else if (ms - lastSignal > 205) latest = null;
    out.push({ ms, shown: display ? latest : null, hit, frame });
  }
  return { out, cpu: cpu / frames };
}
const quantile = (v, q) =>
  v.length
    ? v.sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(q * v.length))]
    : NaN;
if (process.argv[1]?.endsWith("tuner-bench.mjs")) {
  const rows = {};
  for (const [name, { notes }] of [
    ["cavaco", instruments[0]],
    ["guitar", instruments[1]],
  ])
    for (const [kind, options] of Object.entries(scenarios)) {
      const s = {
        seen: 0,
        n: 0,
        first: [],
        err: [],
        cover: 0,
        slots: 0,
        wrong: 0,
        hits: 0,
        cpu: 0,
      };
      for (const rate of [44100, 48000])
        for (const [index, hz] of notes.entries())
          for (let trial = 0; trial < 3; trial++) {
            const cents = (options.cents ?? 0) + (trial - 1) * 1.5;
            const { out, cpu } = run(
              synth(hz, notes, index, rate, { ...options, cents }),
              rate,
              notes,
            );
            s.n++;
            s.cpu += cpu;
            let first = null;
            for (const f of out) {
              if (f.ms < 152) continue;
              const good = f.shown && f.shown.index === index;
              if (good) first ??= f.ms - 120;
              if (f.shown && !good) s.wrong++;
              if (good)
                s.err.push(Math.abs(1200 * Math.log2(f.shown.hz / hz) - cents));
              if (f.ms >= 350 && f.ms < 1900) {
                s.slots++;
                s.cover += +!!good;
              }
              s.hits += +f.hit;
            }
            if (first !== null) {
              s.seen++;
              s.first.push(first);
            }
          }
      rows[name + " " + kind] = {
        seen: s.seen + "/" + s.n,
        "first ms": quantile(s.first, 0.5),
        "first p90": quantile(s.first, 0.9),
        "err p50": +quantile(s.err, 0.5)?.toFixed(2),
        "err p95": +quantile(s.err, 0.95)?.toFixed(2),
        "cover %": Math.round((100 * s.cover) / s.slots),
        wrong: s.wrong,
        hits: s.hits,
        "cpu ms": +(s.cpu / s.n).toFixed(2),
      };
    }
  // Nobody is playing: whatever appears here is invented.
  for (const [name, { notes }] of [
    ["cavaco", instruments[0]],
    ["guitar", instruments[1]],
  ])
    for (let click = 0; click < 6; click++)
      for (const clickLevel of [0.05, 0.3]) {
        let ghost = 0,
          hits = 0,
          frames = 0;
        for (const rate of [44100, 48000])
          for (const hz of [1, 2]) {
            const { out } = run(
              synth(hz, notes, 0, rate, {
                pluck: false,
                click,
                clickLevel,
                seconds: 4,
              }),
              rate,
              notes,
            );
            for (const f of out) {
              frames++;
              ghost += +!!f.shown;
              hits += +f.hit;
            }
          }
        rows[`${name} only click ${click} @${clickLevel}`] = {
          wrong: ghost,
          hits,
        };
      }
  const quiet = {
    "strummed chord": { ring: 1 },
    "other instrument G2": { bass: 98 },
    "other instrument A2": { bass: 110 },
    "other instrument E3": { bass: 164.8 },
    "low voice 130": { bass: 130 },
    "hum alone": { pluck: false, hum: 0.05 },
    "noise alone": { pluck: false, noise: 0.03 },
  };
  for (const [name, options] of Object.entries(quiet)) {
    const { notes } = instruments[0];
    let ghost = 0,
      hits = 0;
    for (const rate of [44100, 48000])
      for (let trial = 0; trial < 4; trial++) {
        const x = synth(
          options.bass ?? notes[trial],
          notes,
          trial,
          rate,
          options,
        );
        for (const f of run(x, rate, notes).out) {
          ghost += +!!f.shown;
          hits += +f.hit;
        }
      }
    rows["cavaco " + name] = { wrong: ghost, hits };
  }
  console.table(rows);
}
