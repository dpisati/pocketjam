// Four 2/4 bars. Each digit is an independently articulated sixteenth.
export const parts = [
  ["Pandeiro", "Pandeiro", "31212132 31232121 31212132 31232112"],
  ["Ganzá", "Shaker", "21312131 21312132 21312131 21312132"],
  ["Triângulo", "Triangle", "10201030 10201020 10201030 10201021"],
  ["Surdo", "Surdo", "20003000 20013000 20003000 20003001"],
  ["Tantã", "Tantã", "30100210 20130210 30100210 20130212"],
  ["Reco-reco", "Scraper", "00210020 00210021 00210020 00210210"],
  ["Tamborim", "Tamborim", "30020300 20300202 03002030 02030202"],
].map(([pt, en, steps]) => ({
  pt,
  en,
  steps: Array.from(steps.replaceAll(" ", ""), Number),
}));
export const defaults = { bpm: 90, volume: 65, enabled: parts.map(() => true) };
export type Mix = typeof defaults;
const tau = 2 * Math.PI;
// Modal resonances, sliding drum modes and filtered noise. Also provides a fully procedural kit.
export function strike(ctx: BaseAudioContext, id: number, power: number) {
  const duration = [
    0.18,
    0.09,
    power === 3 ? 0.54 : 0.115,
    power === 3 ? 0.5 : 0.18,
    0.24,
    0.125,
    0.105,
  ][id];
  const rate = ctx.sampleRate;
  const sample = ctx.createBuffer(1, Math.ceil(duration * rate), rate);
  const out = sample.getChannelData(0);
  let prev = 0,
    low = 0,
    seed = 71 + id * 17 + power;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate;
    seed = (seed * 16807) % 2147483647;
    const noise = seed / 1073741824 - 1;
    const high = (noise - prev) * 0.5;
    prev = noise;
    low += 0.22 * (noise - low);
    const decay = (speed: number) => Math.exp(-speed * t);
    const sine = (freq: number) => Math.sin(tau * t * freq);
    const skin = (hz: number, bend: number) =>
      Math.sin(tau * (hz * t + bend * (1 - decay(105))));
    let x = 0;
    switch (id) {
      case 0: {
        const jingles =
          (high * 0.55 + 0.11 * sine(3920) + 0.08 * sine(5470)) *
          decay(35) *
          (1 + 0.28 * sine(111));
        x =
          jingles +
          (power === 3
            ? 0.78 * skin(176, 0.85) * decay(26)
            : power === 2
              ? 0.53 * (noise - low) * decay(85)
              : 0.15 * skin(356, 0.48) * decay(75));
        break;
      }
      case 1:
        x = high * (1 - decay(360)) * decay(67) * (1 + 0.28 * sine(213));
        break;
      case 2:
        x =
          (sine(1855) +
            0.45 * sine(3282) +
            0.45 * sine(4887) +
            0.27 * sine(6788)) *
            decay(power === 3 ? 9 : 60) +
          high * decay(180);
        break;
      case 3:
        x =
          (skin(power === 3 ? 69 : 87, 0.46) + 0.32 * skin(139, 0.34)) *
            decay(power === 3 ? 9 : 33) +
          1.2 * low * decay(120);
        break;
      case 4:
        x =
          (skin(power === 3 ? 122 : 158, 0.66) + 0.37 * skin(243, 0.52)) *
            decay(power === 1 ? 60 : 21) +
          noise * decay(136);
        break;
      case 5: {
        const tooth = (t * 97 + 230 * t * t) % 1;
        x =
          (noise - low + 0.4 * sine(1490)) *
          Math.exp(-tooth * 4.5) *
          Math.sin((Math.PI * t) / duration);
        break;
      }
      case 6:
        x =
          (skin(660, 0.6) + 0.58 * skin(1072, 0.48) + 0.31 * skin(1783, 0.28)) *
            decay(54) +
          0.92 * noise * decay(130);
        break;
    }
    out[i] =
      x *
      [0.22, 0.22, 0.065, 0.45, 0.25, 0.29, 0.14][id] *
      [0, 0.42, 0.71, 1][power] *
      Math.min(1, t * 5000, (duration - t) * 450);
  }
  return sample;
}
export function createDrums(
  ctx: BaseAudioContext,
  initial: Mix,
  bank?: AudioBuffer,
) {
  const master = ctx.createGain();
  master.connect(ctx.destination);
  master.gain.value = initial.volume / 100;
  const tracks = parts.map((_, id) => {
    const gain = ctx.createGain(),
      pan = ctx.createStereoPanner();
    pan.pan.value = [-0.24, 0.42, -0.4, 0, 0.08, -0.32, 0.24][id];
    gain.connect(pan).connect(master);
    gain.gain.value = initial.enabled[id] ? 1 : 0;
    return {
      gain,
      counts: [0, 0, 0, 0],
      samples: [1, 2, 3].map((n) => strike(ctx, id, n)),
    };
  });
  function hit(step: number, next: number, delta: number, mix: Mix) {
    const at = next + [0, 0.035, -0.024, -0.04][step % 4] * delta;
    parts.forEach((part, id) => {
      const power = part.steps[step];
      if (!power || !mix.enabled[id]) return;
      const track = tracks[id];
      const count = track.counts[power]++;
      const variation = Math.sin(count * 4.31 + id * 3 + step);
      const time = Math.max(
        0,
        at +
          [0, -0.028, 0.003, -0.005, 0.005, -0.012, 0.002][id] +
          variation * 0.003,
      );
      const velocity = 1 + 0.08 * Math.cos(count * 5.4 + id + step);
      function play(
        buffer: AudioBuffer,
        rate: number,
        level: number,
        offset?: number,
      ) {
        const src = ctx.createBufferSource(),
          amp = ctx.createGain();
        src.buffer = buffer;
        src.playbackRate.value = rate * (1 + 0.014 * variation);
        amp.gain.value = level * velocity;
        src.connect(amp).connect(track.gain);
        if (offset === undefined) src.start(time);
        else src.start(time, offset, 0.5);
      }
      // Six half-second slots per voice, two takes per articulation.
      if (bank) {
        const offset = (id * 6 + (power - 1) * 2 + (count % 2)) / 2;
        const rate = [
          1,
          1.09,
          1,
          power === 3 ? 0.8 : 1.03,
          power === 1 ? 1.24 : 0.78,
          1.12,
          1.07,
        ][id];
        play(
          bank,
          rate,
          [0.29, 0.114, 0.076, 0.43, 0.24, 0.107, 0.176][id] *
            [0, 0.48, 0.73, 1][power],
          offset,
        );
      }
      if (!bank || id === 3 || id === 4)
        play(track.samples[power - 1], 1, bank ? 0.23 : 1);
    });
    return at;
  }
  return { hit, master, tracks };
}
export function ensemble(
  ctx: AudioContext,
  initial: Mix,
  onStep: (step: number) => void,
) {
  let kit: ReturnType<typeof createDrums> | undefined;
  async function load() {
    const res = await fetch("/hits.wav");
    if (!res.ok) throw Error("Kit");
    return ctx.decodeAudioData(await res.arrayBuffer());
  }
  let mix = initial,
    step = 0,
    next = ctx.currentTime + 0.075,
    timer = 0,
    frame = 0,
    closed = false;
  const queue: { step: number; at: number }[] = [];
  function schedule() {
    const now = ctx.currentTime;
    const delta = 15 / mix.bpm;
    if (next < now - 0.02) {
      const skip = Math.ceil((now - next) / delta);
      next += skip * delta;
      step = (step + skip) % 32;
    }
    while (next < now + 0.13) {
      const at = kit!.hit(step, next, delta, mix);
      queue.push({ step, at });
      next += delta;
      step = (step + 1) % 32;
    }
  }
  function paint() {
    const now = ctx.currentTime - (ctx.outputLatency || 0);
    while (queue.length && queue[0].at <= now) onStep(queue.shift()!.step);
    frame = requestAnimationFrame(paint);
  }
  function halt() {
    clearInterval(timer);
    cancelAnimationFrame(frame);
    timer = 0;
  }
  return {
    update(value: Mix) {
      mix = value;
      if (!kit) return;
      const { tracks, master } = kit;
      tracks.forEach(({ gain }, id) =>
        gain.gain.setTargetAtTime(
          mix.enabled[id] ? 1 : 0,
          ctx.currentTime,
          0.003,
        ),
      );
      master.gain.setTargetAtTime(mix.volume / 100, ctx.currentTime, 0.01);
    },
    async resume() {
      await ctx.resume();
      if (!kit) {
        const bank = await load().catch(() => undefined);
        if (closed) return;
        kit = createDrums(ctx, mix, bank);
        next = ctx.currentTime + 0.075;
      }

      if (!closed && !timer) {
        schedule();
        paint();
        timer = window.setInterval(schedule, 24);
      }
    },
    pause() {
      halt();
      return ctx.suspend();
    },
    close() {
      closed = true;
      halt();
      void ctx.close();
    },
  };
}
