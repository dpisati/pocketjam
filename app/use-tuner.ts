import { useEffect, useRef, useState } from "react";
import { pitch, measure } from "@/lib/pitch.mjs";
import { instruments } from "@/lib/tuning.mjs";
export const xForCents = (c: number) => 50 + (41 * c) / (32 + Math.abs(c));
type Sample = {
  at: number;
  index: number;
  cents: number;
  breakBefore: boolean;
};
export function useTuner(enabled: boolean) {
  const busy = useRef(false);
  const samples = useRef<Sample[]>([]);
  const [trace, draw] = useState("");
  const [opacity, fade] = useState(1);
  type Reading = { hz: number; index: number; cents: number };
  const latest = useRef<Reading | null>(null),
    smooth = useRef<Reading | null>(null);
  function clearTrace() {
    samples.current = [];
    latest.current = null;
    smooth.current = null;
    fade(1);
    draw("");
  }
  const [status, set] = useState("off"),
    [error, fail] = useState(""),
    [manual, choose] = useState<number | null>(null);
  const [reading, show] = useState<{
    hz: number;
    index: number;
    cents: number;
  } | null>(null);
  const [instrument, setInstrument] = useState(0);
  const tuning = useRef(0);
  function changeInstrument(index: number) {
    tuning.current = index;
    setInstrument(index);
    select(null);
  }
  const target = useRef<number | null>(null),
    cleanup = useRef(() => {});
  function select(i: number | null) {
    clearTrace();
    target.current = i;
    choose(i);

    show(null);
  }
  function stop() {
    clearTrace();
    cleanup.current();
    set("off");
    show(null);
  }
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  useEffect(() => {
    if (!enabled) return;
    function visibility() {
      if (document.hidden) stop();
      else void start();
    }
    const initial = window.setTimeout(visibility, 0);
    window.addEventListener("pagehide", stop);
    window.addEventListener("pageshow", visibility);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      clearTimeout(initial);
      window.removeEventListener("pagehide", stop);
      window.removeEventListener("pageshow", visibility);
      document.removeEventListener("visibilitychange", visibility);
      cleanup.current();
    };
  }, [enabled]);
  async function start() {
    if (!enabled || busy.current || document.hidden) return;

    fail("");
    if (!navigator.mediaDevices?.getUserMedia)
      return fail("Abra em HTTPS ou localhost para usar o microfone.");
    busy.current = true;
    set("asking");
    let ctx: AudioContext | undefined,
      stream: MediaStream | undefined,
      timer = 0,
      frame = 0,
      cancel = false;
    cleanup.current = () => {
      busy.current = false;
      cancel = true;
      clearInterval(timer);
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((t) => {
        t.onended = null;
        t.stop();
      });
      ctx?.close().catch(() => {});
      cleanup.current = () => {};
    };
    try {
      const audio = (ctx = new AudioContext());
      void audio.resume().catch(() => {});
      const input = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      if (cancel) {
        input.getTracks().forEach((t) => t.stop());
        return;
      }
      stream = input;
      await Promise.race([
        audio.resume().catch(() => {}),
        new Promise((resolve) => setTimeout(resolve, 800)),
      ]);
      if (!cancel && audio.state !== "running") {
        stop();
        fail("Toque para liberar o áudio.");
        return;
      }
      if (cancel) return;
      input.getAudioTracks()[0].onended = () => {
        stop();
        fail("Microfone desconectado. Tente novamente.");
      };
      const analyser = audio.createAnalyser();
      analyser.fftSize = audio.sampleRate > 60000 ? 4096 : 2048;
      audio.createMediaStreamSource(input).connect(analyser);
      const data = new Float32Array(analyser.fftSize);
      let lastSignal = 0,
        lastFrame = 0,
        candidate = -1,
        repeats = 0,
        valid = false;
      set("on");
      // Keep the previous target through short attacks and boundary jitter.
      timer = window.setInterval(() => {
        analyser.getFloatTimeDomainData(data);
        const hz = pitch(data, audio.sampleRate);
        valid = false;
        if (!hz) {
          if (performance.now() - lastSignal > 180) {
            candidate = -1;
            repeats = 0;
          }
          return;
        }
        const notes = instruments[tuning.current].notes;
        let next = measure(
          hz,
          notes,
          target.current === -1 ? null : target.current,
        );
        if (
          target.current === -1 ||
          (target.current === null && Math.abs(next.cents) > 265)
        ) {
          // There is no open string target here. Track chromatic deviation.
          const absolute = 1200 * Math.log2(hz / 440);
          next = {
            hz,
            index: -1,
            cents: absolute - 100 * Math.round(absolute / 100),
          };
        }
        const prev = latest.current;
        if (prev && prev.index !== next.index) {
          const held = measure(hz, notes, Math.max(0, prev.index));
          if (
            prev.index >= 0 &&
            next.index >= 0 &&
            Math.abs(held.cents) - Math.abs(next.cents) < 32
          ) {
            next = held;
          } else {
            if (candidate !== next.index) {
              candidate = next.index;
              repeats = 0;
            }
            if (++repeats < 4) return;
            // A confirmed automatic change retains the time history.
          }
        }
        candidate = -1;
        repeats = 0;
        valid = true;
        latest.current = next;
        lastSignal = performance.now();
      }, 32);
      function render() {
        const now = performance.now(),
          dt = now - lastFrame;
        lastFrame = now;
        const history = samples.current;
        const next = latest.current;
        const age = now - lastSignal;
        if (next && valid && age < 90) {
          const prev = smooth.current ?? next;
          const alpha = 1 - Math.exp(-Math.min(dt, 38) / 54);
          const point = {
            index: next.index,
            cents: prev.cents + (next.cents - prev.cents) * alpha,
            hz:
              prev.index === next.index
                ? prev.hz + (next.hz - prev.hz) * alpha
                : next.hz,
          };
          smooth.current = point;
          show(point);
          fade(1);
          const last = history.at(-1);
          if (target.current !== -1)
            history.push({
              ...point,
              at: now,
              breakBefore: !last || now - last.at > 224,
            });
        } else if (next && age > 340) {
          fade(Math.max(0.15, 1 - (age - 340) / 330));
          if (age > 680) {
            show(null);
            latest.current = null;
            smooth.current = null;
            fade(1);
          }
        }
        while (history.length && history[0].at < now - 3200) history.shift();
        draw(
          history
            .map(
              (v, i) =>
                (!i || v.breakBefore ? "M" : "L") +
                xForCents(v.cents).toFixed(2) +
                " " +
                (i === history.length - 1 && age < 200
                  ? 0
                  : (now - v.at) / 32
                ).toFixed(2),
            )
            .join(" "),
        );
        frame = requestAnimationFrame(render);
      }
      render();
    } catch (e) {
      if (cancel) return;
      stop();
      fail(
        e instanceof DOMException && e.name === "NotAllowedError"
          ? "Permita o microfone nas configurações do site."
          : "Microfone indisponível. Confira o dispositivo e tente de novo.",
      );
    }
  }
  return {
    trace,
    opacity,
    status,
    error,
    manual,
    select,
    reading,
    instrument,
    changeInstrument,

    start,
    stop,
  };
}
