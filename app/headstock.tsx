export default function Headstock({
  active,
  guitar,
}: {
  active: number | null;
  guitar: boolean;
}) {
  const rows = guitar ? [52, 106, 160] : [70, 145];
  const outline = guitar
    ? "M43 266V209Q43 192 27 178L24 27Q42 34 52 16Q80 28 108 16Q118 34 136 27L133 178Q117 192 117 209V266Z"
    : "M43 266 L43 209 Q43 193 30 174 L22 39 Q22 25 35 24 Q60 22 80 10 Q100 22 125 24 Q138 25 138 39 L130 174 Q117 193 117 209 L117 266Z";
  return (
    <svg aria-hidden viewBox="0 0 160 260" className="wood">
      <defs>
        <linearGradient id="wood">
          <stop stopColor="#542619" />
          <stop offset=".28" stopColor="#ac6137" />
          <stop offset=".64" stopColor="#74351e" />
          <stop offset="1" stopColor="#3d1d16" />
        </linearGradient>
        <linearGradient id="steel" x2="0" y2="1">
          {["#666661", "#fffdeb", "#9b9b95", "#505051", "#d9d8c9"].map(
            (c, i) => (
              <stop key={c} offset={i / 4} stopColor={c} />
            ),
          )}
        </linearGradient>
        <pattern
          id="grain"
          width="17"
          height="240"
          patternUnits="userSpaceOnUse"
        >
          {[1, 4, 6, 11, 13, 14].map((x) => (
            <path
              key={x}
              d={`M${x} 0 q${x / 2} 54 0 120 t0 120`}
              fill="none"
              stroke="#260e08"
              opacity=".23"
              strokeWidth={(x % 3) * 0.42 + 0.3}
            />
          ))}
        </pattern>
        <g id="peg">
          <rect width="32" height="10" x="7" y="-5" fill="url(#steel)" />
          <rect width="15" height="28" rx="5" fill="url(#steel)" y="-14" />
        </g>
      </defs>
      {rows.map((y) => (
        <g key={y}>
          <use href="#peg" transform={`translate(0 ${y})`} />
          <use href="#peg" transform={`translate(160 ${y}) scale(-1 1)`} />
        </g>
      ))}
      <path d={outline} fill="url(#wood)" stroke="#261716" strokeWidth="7" />
      <path d={outline} fill="url(#grain)" stroke="#eebc80" strokeWidth="2" />
      <path d="M44 209H116V260H44Z" fill="#291b17" />
      <path d="M43 242H117" stroke="url(#steel)" strokeWidth="4" />
      <rect x="42" y="201" width="76" height="9" rx="2" fill="#ebdabc" />
      <path
        fill="#ffe1ad"
        d="M80 28L86 42L80 56L74 42Z M80 88L83 104L90 108L83 112L80 128L77 112L70 108L77 104Z"
      />
      {[...rows.slice().reverse(), ...rows].map((y, i) => {
        const x = i < rows.length ? 48 : 112,
          s = guitar ? 50 + i * 12 : 53 + i * 18;
        return (
          <g key={i}>
            <circle
              cx={x}
              cy={y}
              r="14"
              fill="url(#steel)"
              stroke="#43291c"
              strokeWidth="2"
            />
            <circle cx={x} cy={y} r="9" fill="#484444" />
            <circle cx={x} cy={y} r="6" fill="url(#steel)" />
            <path
              d={`M${x} ${y - 5} Q${x + (i < rows.length ? 8 : -8)} ${y - 5} ${x + (i < rows.length ? 6 : -6)} ${y + 5} L${s} 204V260`}
              stroke={active === i ? "#60ffcd" : "#efe5cf"}
              strokeWidth={active === i ? 2.6 : 1.6 - i * 0.22}
              fill="none"
            />
          </g>
        );
      })}
    </svg>
  );
}
