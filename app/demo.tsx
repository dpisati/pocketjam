import { Confirmation } from "./confirmation";
import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

// A periodic G4 tuning gesture. Both the trace and the readout sample this
// same visual model. No audio context or microphone runs on the landing page.
const gesture = [
  [0, -23],
  [0.48, -31],
  [1.35, -18],
  [2.65, 9],
  [3.05, 12],
  [4.15, -7],
  [4.95, 2.5],
  [5.7, -1],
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
  return (
    x +
    (y - x) * u * u * (3 - 2 * u) +
    (0.22 + 0.008 * Math.abs(x)) * Math.sin((time * Math.PI * 6) / 9.4)
  );
}
function position(t: number) {
  const c = cents(t);
  return 195 + (148.42 * c) / (32 + Math.abs(c));
}
export default function Demo({ en }: { en: boolean }) {
  const svg = useRef<SVGSVGElement>(null);
  const [paused, pause] = useState(false),
    [reduced, reduce] = useState(true);
  const time = useRef(0);
  const [confirmed, setConfirmed] = useState(false);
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
      numbers = root.querySelector(".demo-data")!,
      tip = root.querySelector(".demo-tip")!;
    function render(t: number) {
      const c = cents(t),
        ok = Math.abs(c) <= 5;
      // The final approach stays within ±5 cents from about 4.4 s.
      setConfirmed(ok && t >= 4.75);
      const x = position(t);
      marker.setAttribute("transform", "translate(" + x.toFixed(2) + " 160.5)");
      const points = [];
      for (let i = 112; i >= 0; i--)
        points.push(
          (i === 112 ? "M" : "L") +
            position(t - (i * 3.2) / 112).toFixed(2) +
            " " +
            (199 + i * 1.5),
        );
      path.setAttribute("d", points.join(" "));
      const f = (392 * 2 ** (c / 1200)).toFixed(1);
      const delta = Math.round(c);
      const label =
        (en ? f : f.replace(".", ",")) +
        " Hz · " +
        (delta > 0 ? "+" : "") +
        delta +
        " cents · " +
        (en ? "Target" : "Alvo") +
        " G4";
      if (numbers.textContent !== label) numbers.textContent = label;
      const guide = ok
        ? en
          ? "In tune!"
          : "No tom!"
        : c < 0
          ? en
            ? "Tighten the string ↑"
            : "Aperte a corda ↑"
          : en
            ? "Loosen the string ↓"
            : "Afrouxe a corda ↓";
      if (tip.textContent !== guide) tip.textContent = guide;
      root.style.setProperty("--note", ok ? "#59edbd" : "#ffc081");
    }
    render(reduced ? 6.2 : time.current);
    if (reduced || paused) return;
    let frame = 0,
      last = 0;
    const animate = (now: number) => {
      if (last)
        time.current = (time.current + Math.min(60, now - last) / 1000) % 9.4;
      last = now;
      render(time.current);
      frame = requestAnimationFrame(animate);
    };
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      last = 0;
      if (entry.isIntersecting) frame = requestAnimationFrame(animate);
    });
    observer.observe(root);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [en, reduced, paused]);
  return (
    <>
      <svg
        className="tuning-demo"
        ref={svg}
        viewBox="0 0 390 844"
        aria-hidden="true"
      >
        <defs>
          <linearGradient
            id="demo-fade"
            x1="0"
            x2="0"
            y1="199"
            y2="367"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#59edbd" />
            <stop offset="1" stopColor="#59edbd" stopOpacity=".15" />
          </linearGradient>
        </defs>
        <path
          fill="none"
          stroke="url(#demo-fade)"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <g transform="translate(195 160.5)">
          <polygon points="-8,25 8,25 0,42" fill="var(--note)" />
          <circle r="26" fill="#101418" stroke="var(--note)" strokeWidth="3" />
          <text y="7" fill="white" fontSize="19" fontWeight="800">
            G4
          </text>
          {confirmed && <Confirmation demo burst={!reduced} />}
        </g>
        <rect x="61" y="369" width="268" height="25" rx="12" fill="#101418" />
        <text
          className="demo-data"
          x="195"
          y="387"
          fontSize="14"
          fill="#b5c2ca"
          fontWeight="650"
        />
        <rect x="101" y="407" width="188" height="24" rx="12" fill="#101418" />
        <text
          className="demo-tip"
          x="195"
          y="424"
          fontSize="15"
          fill="var(--note)"
          fontWeight="750"
        />
        <circle
          cx="46"
          cy="541"
          r="30"
          fill="#59edbd18"
          stroke="#59edbd"
          strokeWidth="2"
        />
      </svg>
      {!reduced && (
        <button
          className="demo-control" data-paused={paused}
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
