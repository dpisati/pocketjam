import type { CSSProperties } from "react";

export function Confirmation({ demo = false, burst = false }) {
  const art = (
    <>
      <g className="stamp">
        <circle r="12" fill="#62f5bf" stroke="#0b2723" strokeWidth="1.6" />
        <polyline points="-5,0 -1.5,4 6,-4" fill="none" stroke="#09221b"
          strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" />
      </g>
      {[-95, -57, -23, 12, 44, 75, 110].map((angle, i) => (
        <g key={angle} transform={`rotate(${angle})`}>
          <rect x="15" y="-1.5" width="6" height="3" rx="1"
            fill={["#42d5a3", "#ffb254", "#7698fa"][i % 3]}
            style={{ "--reach": (13 + (i % 3) * 6) + "px" } as CSSProperties} />
        </g>
      ))}
    </>
  );
  return demo ? (
    <g transform="translate(28.64 0)" className="confirmation" data-burst={burst}>
      {art}
    </g>
  ) : (
    <svg aria-hidden="true" className="confirmation" data-burst={burst} viewBox="-13 -13 26 26">
      {art}
    </svg>
  );
}
