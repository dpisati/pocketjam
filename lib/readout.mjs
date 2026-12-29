// Filter the readout only. The hit gate continues to use measured samples.
export function createReadout() {
  let recent = [];
  return (point, now) => {
    const prev = recent.at(-1);
    if (!prev || point.index !== prev.index || now - prev.now > 150)
      recent = [];
    recent.push({ ...point, now });
    recent = recent.filter((p) => now - p.now <= 145).slice(-5);
    if (recent.length < 3) return point;
    const ordered = recent.map((p) => p.cents).sort((a, b) => a - b);
    const middle = ordered.slice(1, -1);
    const center = middle.reduce((a, b) => a + b, 0) / middle.length;
    // A deliberate adjustment in the same direction gets a faster response.
    const last = prev.cents - center,
      delta = point.cents - center;
    const moving =
      delta * last > 0 && Math.abs(delta) > 6 && Math.abs(last) > 3;
    const cents = moving ? (point.cents + prev.cents) / 2 : center;
    return {
      ...point,
      cents,
      hz: point.hz * 2 ** ((cents - point.cents) / 1200),
    };
  };
}
export function xForCents(c) {
  // Keep the direction and a continuous scale, with less gain near zero.
  const gain = 0.28 + (0.72 * c * c) / (64 + c * c);
  return 50 + (41 * c * gain) / (32 + Math.abs(c));
}
