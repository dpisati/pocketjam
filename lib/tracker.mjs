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
  let locked = false,
    badge = null,
    tolerance = 0;
  function reset() {
    held = badge = outside = null;
    pending = [];
    stable = [];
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
    const reject = () => {
      stable = [];
      outside = null;
      if (now - lastInside > 110) badge = null;
      return { reading: null, badge, hit: false };
    };
    if (!sample || gap <= 0) {
      pending = [];
      return reject();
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
    const following = held && now - lastGood < 205;
    if (following && manual === null && held.index !== next.index) {
      const same = measure(hz, notes, held.index);
      if (Math.abs(same.cents) - Math.abs(next.cents) < 32) next = same;
    }

    // Require a repeatable pitch before showing an attack or a large jump.
    const jump =
      !following ||
      held.index !== next.index ||
      Math.abs(next.cents - held.cents) > 65;
    if (jump) {
      const prev = pending.at(-1);
      if (
        !prev ||
        prev.index !== next.index ||
        Math.abs(prev.cents - next.cents) > 32
      )
        pending = [];
      pending.push({ ...next, now });
      if (pending.length < 4 || now - pending[0].now < 86) return reject();
    }
    pending = [];
    if (held?.index !== next.index) {
      locked = false;
      badge = null;
      stable = [];
      outside = null;
    }
    held = next;
    lastGood = now;
    if (manual === -1 || confidence < 0.94)
      return { ...reject(), reading: next };
    const error = Math.abs(next.cents);
    if (error > limit) {
      stable = [];
      if (error > limit + 2 && now - lastInside >= 90) badge = null;
      outside = error >= limit + 3 ? (outside ?? now) : null;
      if (outside !== null && now - outside >= 180) locked = false;
    } else {
      lastInside = now;
      outside = null;
      if (!badge) {
        stable.push({ now, c: next.cents });
        while (stable.length > 16 && now - stable[1].now >= 500) stable.shift();
        if (stable.length >= 16 && now - stable[0].now >= 500) {
          const values = stable.map((s) => s.c);
          const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
          const spread = Math.max(...values) - Math.min(...values);
          const drift = Math.abs(
            mean(values.slice(-5)) - mean(values.slice(0, 5)),
          );
          if (spread <= 4 && drift <= 2) {
            const hit = !locked;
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
