import { Confirmation } from "./confirmation";
import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

// A periodic G4 tuning gesture. Both the trace and the readout sample this
// same visual model. No audio context or microphone runs on the landing page.
const gesture = [
  [0, -23],
  [0.45, -28],
  [1.22, -16],
  [2.32, 7],
  [2.62, 9],
  [3.46, -5.5],
  [4.22, 1.8],
  [5.1, -0.8],
  [6.38, 0.3],
  [7.95, 0],
  [8.75, -9],
  [9.4, -23],
];
function cents(t: number) {
  const time = (t + 9.4) % 9.4;
  const i = gesture.findIndex(([at]) => at > time);
  const [a, x] = gesture[i - 1],
    [b, y] = gesture[i];
  const u = (time - a) / (b - a);
  const base = x + (y - x) * u * u * (3 - 2 * u);
  return (
    base +
    (0.22 + 0.008 * Math.abs(base)) * Math.sin((time * Math.PI * 6) / 9.4)
  );
}
// CSS pixels from the 390 × 844 tuner capture. Keep the SVG in these
// coordinates and scale it with the screenshot, never with the outer phone.
const pinY = 202.56,
  traceTop = 241.98,
  traceBottom = 368.89;
function markerAt(t: number) {
  return "translate(" + position(t).toFixed(2) + " " + pinY + ")";
}
function position(t: number) {
  const c = cents(t);
  return 195 + (148.42 * c) / (32 + Math.abs(c));
}
function trail(t: number) {
  const points = [];
  for (let i = 84; i >= 0; i--)
    points.push(
      (i === 84 ? "M" : "L") +
        position(t - (i * 3.2) / 84).toFixed(2) +
        " " +
        (traceTop + ((traceBottom - traceTop) * i) / 84).toFixed(2),
    );
  return points.join(" ");
}

function reading(c: number, en: boolean) {
  const f = (392 * 2 ** (c / 1200)).toFixed(1);
  const delta = Math.round(c);
  return (
    (en ? f : f.replace(".", ",")) +
    " Hz · " +
    (delta > 0 ? "+" : "") +
    delta +
    " cents · " +
    (en ? "Target" : "Alvo") +
    " G4"
  );
}

const confirmedAt = 3.95;
function inTune(t: number) {
  return t >= confirmedAt && t < 8.36;
}
const initialTrail = trail(0);
const initialMarker = markerAt(0);

export default function Demo({ en }: { en: boolean }) {
  const svg = useRef<SVGSVGElement>(null);
  const [paused, pause] = useState(false),
    [reduced, reduce] = useState<boolean | null>(null);
  const time = useRef(0);

  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => reduce(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    const root = svg.current!;
    const path = root.querySelector("path")!,
      marker = root.querySelector("g")!,
      numbers = root.querySelector(".demo-data")!;
    const badge = root.querySelector(".confirmation")!;
    let lastRead = -1;
    function render(t: number) {
      marker.setAttribute("transform", markerAt(t));
      path.setAttribute("d", trail(t));
      const settled = inTune(t);
      if (badge.getAttribute("data-burst") !== String(settled)) {
        badge.setAttribute("data-burst", String(settled));
        root.style.setProperty("--note", settled ? "#59edbd" : "#ffc081");
      }
      if (t < lastRead || t - lastRead >= 0.125) {
        lastRead = t;
        const label = reading(cents(t), en);
        if (numbers.textContent !== label) numbers.textContent = label;
      }
    }
    if (reduced === null) return;
    render(reduced ? 6.2 : time.current);
    if (reduced || paused) return;
    let frame = 0,
      last = 0;
    const animate = (now: number) => {
      frame = requestAnimationFrame(animate);
      if (last && now - last < 31) return;
      if (last)
        time.current = (time.current + Math.min(60, now - last) / 1000) % 9.4;
      last = now;
      render(time.current);
    };
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      last = 0;
      root.toggleAttribute("data-running", entry.isIntersecting);
      if (entry.isIntersecting) frame = requestAnimationFrame(animate);
    });
    observer.observe(root);
    return () => {
      observer.disconnect();
      root.removeAttribute("data-running");
      cancelAnimationFrame(frame);
    };
  }, [en, reduced, paused]);
  return (
    <>
      <svg
        className="tuning-demo"
        ref={svg}
        viewBox="0 120 390 290"
        aria-hidden="true"
      >
        <defs>
          <linearGradient
            id="demo-fade"
            x1="0"
            x2="0"
            y1={traceTop}
            y2={traceBottom}
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#59edbd" />
            <stop offset="1" stopColor="#59edbd" stopOpacity=".15" />
          </linearGradient>
        </defs>
        <path
          fill="none"
          d={initialTrail}
          stroke="url(#demo-fade)"
          strokeWidth="2.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <g transform={initialMarker}>
          <polygon points="-7,24.43 7,24.43 0,41.43" fill="var(--note)" />
          <circle
            r="25.93"
            fill="#101418"
            stroke="var(--note)"
            strokeWidth="3"
          />
          <text y="7" fill="white" fontSize="19" fontWeight="800">
            G4
          </text>
          <Confirmation demo />
        </g>
        <rect
          x="14"
          y="374.91"
          width="362"
          height="24"
          rx="12"
          fill="#101418"
          fillOpacity=".91"
        />
        <text
          className="demo-data"
          x="195"
          y="392"
          fontSize="14"
          fill="#b5c2ca"
          fontWeight="550"
        >
          {reading(cents(0), en)}
        </text>
      </svg>
      {reduced === false && (
        <button
          className="demo-control"
          data-paused={paused}
          onClick={() => pause(!paused)}
          aria-label={
            paused
              ? en
                ? "Play tuning demo"
                : "Reproduzir demonstração"
              : en
                ? "Pause tuning demo"
                : "Pausar demonstração"
          }
        >
          {paused ? <Play /> : <Pause />}
        </button>
      )}
    </>
  );
}
