export const patterns = [
  { name: "Uma nota", times: [0] },
  { name: "Duas iguais", times: [0, 0.5] },
  { name: "Tercina", times: [0, 1 / 3, 2 / 3] },
  { name: "Quatro iguais", times: [0, 0.25, 0.5, 0.75] },
  { name: "Swing", times: [0, 2 / 3] },
  { name: "Pontuada", times: [0, 0.75] },
  { name: "Duas curtas", times: [0, 0.25, 0.5] },
  { name: "Duas finais", times: [0, 0.5, 0.75] },
];
export const sounds = [
  "Madeira",
  "Digital",
  "Sino",
  "Grave",
  "Baqueta",
  "Estalo",
];
export const initial = {
  bpm: 100,
  beats: 4,
  division: 0,
  accents: [0],
  muted: [] as number[],
  sound: 0,
  volume: 70,
};
export type Setup = typeof initial;
export const limit = (n: number) => Math.round(Math.max(20, Math.min(300, n)));
export function tapBpm(taps: number[], now: number) {
  if (now - taps[taps.length - 1] > 3200) taps.length = 0;
  taps.push(now);
  if (taps.length > 7) taps.shift();
  return taps.length > 1
    ? limit((60000 * (taps.length - 1)) / (now - taps[0]))
    : null;
}
export function click(
  ctx: AudioContext,
  time: number,
  settings: Setup,
  level: number,
) {
  const { volume, sound } = settings;
  const base = [850, 1120, 1350, 240, 1820, 640][sound];
  const duration = [0.05, 0.035, 0.14, 0.12, 0.018, 0.032][sound];
  const tone = ctx.createOscillator(),
    gain = ctx.createGain();
  const hz = base * [0.77, 1, 1.48][level];
  tone.type = sound === 4 || sound === 5 ? "triangle" : "sine";
  tone.frequency.setValueAtTime(hz, time);
  if (sound === 0 || sound === 3 || sound === 5)
    tone.frequency.exponentialRampToValueAtTime(
      hz * 0.53,
      time + duration * 0.5,
    );
  const peak = (volume / 100) * [0.16, 0.34, 0.55][level];
  gain.gain.setValueAtTime(0, time);
  gain.gain.linearRampToValueAtTime(peak, time + 0.001);
  gain.gain.exponentialRampToValueAtTime(0.00001, time + duration);
  tone.connect(gain).connect(ctx.destination);
  tone.start(time);
  tone.stop(time + duration);
  return tone;
}
export function play(
  ctx: AudioContext,
  current: () => Setup,
  flash: (beat: number, sub: number, elapsed: number) => void,
  lookahead: () => number = () => 0.095,
) {
  let start = ctx.currentTime + 0.04,
    beatStart = start,
    beat = 0,
    sub = 0,
    frame = 0;
  const voices = new Map<OscillatorNode, { beat: number; time: number }>();
  const pending: {
    time: number;
    beat: number;
    sub: number;
    beatStart: number;
  }[] = [];
  let applied = current();
  // After a long lookahead, drop distant clicks so an edit is heard right away.
  function rewind() {
    const keep = ctx.currentTime + 0.095;
    const index = pending.findIndex((p) => p.time > keep);
    if (index < 0) return;
    ({ beatStart, beat, sub } = pending[index]);
    pending.length = index;
    for (const [voice, { time }] of voices)
      if (time > keep) {
        voice.stop();
        voices.delete(voice);
      }
  }
  // Audio is scheduled on the context clock, independent of screen refresh.
  function schedule() {
    const s = current(),
      times = patterns[s.division].times;
    if (s !== applied) {
      applied = s;
      rewind();
    }
    const period = 60 / s.bpm;
    for (const [voice, { beat }] of voices)
      if (s.muted.includes(beat)) {
        voice.stop();
        voices.delete(voice);
      }
    if (sub >= times.length) {
      sub = 0;
      beat++;
      beatStart += period;
    }
    if (beatStart + period < ctx.currentTime) {
      beatStart = ctx.currentTime + 0.02;
      sub = 0;
      beat = 0;
    }
    while (true) {
      beat %= s.beats;
      const time = beatStart + period * times[sub];
      if (time > ctx.currentTime + lookahead()) break;
      if (time >= ctx.currentTime - 0.008) {
        if (!s.muted.includes(beat)) {
          const voice = click(
            ctx,
            time,
            s,
            sub ? 0 : s.accents.includes(beat) ? 2 : 1,
          );
          voices.set(voice, { beat, time });
          voice.onended = () => voices.delete(voice);
        }
        pending.push({ time, beat, sub, beatStart });
      }
      if (++sub === times.length) {
        sub = 0;
        beat++;
        beatStart += period;
      }
    }
  }
  function draw() {
    const now = ctx.currentTime - (ctx.outputLatency || 0);
    while (pending.length && pending[0].time <= now) {
      const next = pending.shift()!;
      flash(next.beat, next.sub, now - start);
    }
    frame = requestAnimationFrame(draw);
  }
  schedule();
  draw();
  const timer = setInterval(schedule, 22);
  return {
    schedule,
    end() {
      clearInterval(timer);
      cancelAnimationFrame(frame);
    },
  };
}
