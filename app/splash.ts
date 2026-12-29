export const splash = [
  [320, 568, 2],
  [375, 667, 2],
  [414, 736, 3],
  [375, 812, 3],
  [414, 896, 2],
  [414, 896, 3],
  [390, 844, 3],
  [393, 852, 3],
  [402, 874, 3],
  [428, 926, 3],
  [430, 932, 3],
  [440, 956, 3],
  [768, 1024, 2],
  [820, 1180, 2],
  [1024, 1366, 2],
].flatMap(([w, h, r]) =>
  ["portrait", "landscape"].map((o, i) => ({
    url: "/splash/" + (i ? h : w) * r + "x" + (i ? w : h) * r + ".png",
    media:
      "(device-width: " +
      w +
      "px) and (device-height: " +
      h +
      "px) and (-webkit-device-pixel-ratio: " +
      r +
      ") and (orientation: " +
      o +
      ")",
  })),
);
