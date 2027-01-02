// Filter the readout only. The hit gate continues to use measured samples.
// A median over almost half a second keeps the needle still while a note rings.
// It follows at once when the last samples agree that the peg has moved.
const median = (values) => {
  const v = [...values].sort((a, b) => a - b);
  return (v[(v.length - 1) >> 1] + v[v.length >> 1]) / 2;
};
export function createReadout() {
  let recent = [];
  return (point, now) => {
    const prev = recent.at(-1);
    if (!prev || point.index !== prev.index || now - prev.now > 210)
      recent = [];
    recent.push({ ...point, now });
    recent = recent.filter((p) => now - p.now <= 420);
    if (recent.length < 3) return point;
    const cents = recent.map((p) => p.cents);
    const settled = median(cents),
      fresh = median(cents.slice(-4));
    const shift = fresh - settled;
    // Trust the window for small differences, the newest samples for large ones.
    const follow = Math.min(1, Math.max(0, (Math.abs(shift) - 1.5) / 3));
    const value = settled + shift * follow;
    return {
      ...point,
      cents: value,
      hz: point.hz * 2 ** ((value - point.cents) / 1200),
    };
  };
}
export function xForCents(c) {
  // Keep the direction and a continuous scale, with less gain near zero.
  const gain = 0.28 + (0.72 * c * c) / (64 + c * c);
  return 50 + (41 * c * gain) / (32 + Math.abs(c));
}
