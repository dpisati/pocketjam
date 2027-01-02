import { measure } from "./pitch.mjs";

// One call per analyser window. Drawing frames never advance either gate.
export function createTracker() {
  let held = null,
    pending = [],
    stable = [],
    previous = -Infinity;
  let lastGood = -Infinity,
    outside = null,
    lastInside = -Infinity;
  // Loudness of the last frames, to tell a new pluck from a string ringing on.
  let levels = [],
    peak = 0;
  let locked = false,
    badge = null,
    tolerance = 0;
  function reset() {
    held = badge = outside = null;
    pending = [];
    stable = [];
    levels = [];
    peak = 0;
    previous = lastGood = lastInside = -Infinity;
    locked = false;
  }
  function push(sample, notes, manual, limit, now) {
    const gap = now - previous;
    previous = now;
    if (gap > 75 || limit !== tolerance) {
      stable = [];
      pending = [];
      outside = null;
      tolerance = limit;
    }
    const reject = (dropout = false) => {
      // Bridge a single missed analysis, never append inferred readings.
      if (!dropout || now - (stable.at(-1)?.now ?? -Infinity) > 76) stable = [];
      outside = null;
      if (now - lastInside > 190) badge = null;
      return { reading: null, badge, hit: false };
    };
    if (!sample || gap <= 0) {
      pending = [];
      return reject(!sample && gap > 0);
    }
    const { hz, confidence } = sample;
    const nearest = measure(hz, notes);
    if (
      !Number.isFinite(hz) ||
      hz <= 0 ||
      Math.abs(nearest.cents) > 265 ||
      confidence < 0.9
    ) {
      pending = [];
      return reject();
    }

    let next =
      manual === null
        ? nearest
        : measure(hz, notes, manual < 0 ? null : manual);
    // A 180 ms speaker guard plus a mobile timer tick can exceed 205 ms.
    // Only bridge an already confirmed pitch on the first fresh frame.
    const resuming = badge && gap >= 175 && now - lastGood < 265;
    const following = held && (resuming || now - lastGood < 205);
    if (following && manual === null && held.index !== next.index) {
      const same = measure(hz, notes, held.index);
      if (Math.abs(same.cents) - Math.abs(next.cents) < 32) next = same;
    }

    // As the plucked string fades, another one still ringing can take over.
    // Stay with the plucked string until the sound grows again.
    if (sample.power) {
      levels = levels.filter((l) => now - l.now <= 320);
      levels.push({ now, power: sample.power });
    }
    if (
      manual === null &&
      held &&
      held.index !== next.index &&
      now - lastGood < 2000 &&
      sample.power < peak * 0.4 &&
      sample.power < Math.min(...levels.map((l) => l.power)) * 1.6
    ) {
      pending = [];
      return reject();
    }

    // Require a repeatable pitch before showing an attack or a large jump.
    // Far between open strings, a brief pitched sound is ambiguous.
    // Retain the normal gate when turning a peg through this region.
    const distant = manual === null && Math.abs(next.cents) > 125;
    const jump =
      !following ||
      held.index !== next.index ||
      Math.abs(next.cents - held.cents) > 65 ||
      (confidence < 0.95 && Math.abs(next.cents - held.cents) > 12);
    if (jump) {
      const prev = pending.at(-1);
      if (
        !prev ||
        prev.index !== next.index ||
        Math.abs(prev.cents - next.cents) > 32
      )
        pending = [];
      pending.push({ ...next, now, confidence, power: sample.power });
      if (
        pending.length < (distant ? 8 : 4) ||
        now - pending[0].now < (distant ? 220 : 86)
      )
        return reject();
    }
    const attack = pending;
    pending = [];
    if (held?.index !== next.index) {
      locked = false;
      badge = null;
      stable = [];
      outside = null;
    }
    peak =
      held?.index === next.index && following
        ? Math.max(peak, sample.power ?? 0)
        : (sample.power ?? 0);
    held = next;
    lastGood = now;
    // A fresh, in-range pitch sustains the visual check at the same
    // confidence used to display the note. Never use this path to earn a hit.
    if (badge && manual !== -1 && Math.abs(next.cents) <= limit + 1.00001) {
      lastInside = now;
      outside = null;
      return { reading: next, badge, hit: false };
    }
    if (manual === -1 || confidence < 0.92)
      return { ...reject(manual !== -1), reading: next };
    const error = Math.abs(next.cents);
    if (error > limit) {
      stable = [];
      if (now - lastInside >= (error > limit + 2 ? 90 : 150)) badge = null;
      outside = error >= limit + 3 ? (outside ?? now) : null;
      if (outside !== null && now - outside >= 180) locked = false;
    } else {
      lastInside = now;
      outside = null;
      if (!badge) {
        // An accepted attack already contains real, same-string observations.
        for (const item of attack.slice(0, -1)) {
          if (Math.abs(item.cents) <= limit && item.confidence >= 0.92)
            stable.push(item);
          else stable = [];
        }
        if (now - stable.at(-1)?.now > 76) stable = [];
        stable.push({
          now,
          cents: next.cents,
          confidence,
          power: sample.power,
        });
        while (stable.length > 1 && now - stable[1].now >= 304) stable.shift();
        const duration = now - stable[0].now;
        // Short plucks lose at least 6 dB while a sustained tone needs longer.
        const fading = sample.power * 4 < stable[0].power;
        if (stable.length >= 8 && duration >= (fading ? 224 : 304)) {
          const values = stable.map((s) => s.cents);
          const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
          const center = mean(values);
          const variance = mean(values.map((c) => (c - center) ** 2));
          const drift = Math.abs(
            mean(values.slice(-3)) - mean(values.slice(0, 3)),
          );
          // Reject near-linear crossings even when a few samples wobble.
          const travel = values
            .slice(1)
            .reduce((sum, c, i) => sum + Math.abs(c - values[i]), 0);
          const sweep =
            Math.abs(values.at(-1) - values[0]) >= travel * 0.8 && drift >= 2;
          if (
            variance <= 7 &&
            !sweep &&
            mean(stable.map((s) => s.confidence)) >= 0.94
          ) {
            const hit = !locked;
            stable = [];
            badge = hit ? "new" : "held";
            locked = true;
            return { reading: next, badge, hit };
          }
        }
      }
    }
    return { reading: next, badge, hit: false };
  }
  return { reset, push };
}
