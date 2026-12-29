import { useEffect, useRef, useState } from "react";
import { pitch, measure } from "@/lib/pitch.mjs";
import { instruments } from "@/lib/tuning.mjs";
export const xForCents = (c: number) => 50 + (41 * c) / (32 + Math.abs(c));
type Sample = { at: number; x: number; active: boolean };
type Trail = {
  path: string;
  x: number;
  changes: { offset: number; active: boolean }[];
};
const idle: Trail = { path: "", x: 50, changes: [] };
function curve(history: Sample[], now: number): Trail {
  const changes: Trail["changes"] = [];
  const y = (p: Sample) => (now - p.at) / 32;
  const commands: string[] = [];
  for (let i = 0; i < history.length; i++) {
    const point = history[i],
      after = history[i + 1];
    if (!i || history[i - 1].active !== point.active) {
      const offset = Math.max(0, 1 - y(point) / 100);
      if (i)
        changes.push({
          offset: Math.max(changes[changes.length - 1].offset, offset - 0.02),
          active: !point.active,
        });
      changes.push({ offset, active: point.active });
    }
    if (!i) commands.push("M" + point.x.toFixed(2) + " " + y(point).toFixed(2));
    else if (after)
      commands.push(
        "Q" +
          point.x.toFixed(2) +
          " " +
          y(point).toFixed(2) +
          " " +
          ((point.x + after.x) / 2).toFixed(2) +
          " " +
          ((y(point) + y(after)) / 2).toFixed(2),
      );
  }
  const x = +history[history.length - 1].x.toFixed(2);
  // Keep the SVG endpoint and the pin on exactly the same frame.
  return { x, path: commands.join(" ") + " L" + x + " 0", changes };
}
// A single soft upward chirp above the playable range of both instruments.
function playConfirmation(audio: AudioContext) {
  if (audio.state !== "running") return 0;
  try {
    const start = audio.currentTime;
    const ping = audio.createOscillator();
    const gain = audio.createGain();
    ping.frequency.setValueAtTime(1070, start);
    ping.frequency.exponentialRampToValueAtTime(1420, start + 0.058);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.055, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.098);
    ping.connect(gain).connect(audio.destination);
    ping.onended = () => { ping.disconnect(); gain.disconnect(); };
    ping.start(start);
    ping.stop(start + 0.1);
    // Ignore the speaker output and the analyser window containing its tail.
    return start + 0.18;
  } catch {
    return 0; // An unavailable output must not interrupt input processing.
  }
}

export function useTuner(enabled: boolean, tolerance: number, sound: boolean) {
  const audible = useRef(sound);
  useEffect(() => { audible.current = sound; }, [sound]);
  const limit = useRef(tolerance);
  useEffect(() => { limit.current = tolerance; }, [tolerance]);
  const [confirmation, confirm] = useState<"new" | "held" | null>(null);
  const gate = useRef({ index: -1, since: 0, outside: 0, locked: false, visible: false });

  const busy = useRef(false),
    samples = useRef<Sample[]>([]);
  const [trace, draw] = useState<Trail>(idle);
  type Reading = { hz: number; index: number; cents: number };
  const latest = useRef<Reading | null>(null),
    smooth = useRef<Reading | null>(null);
  function clearTrace() {
    gate.current = { index: -1, since: 0, outside: 0, locked: false, visible: false };
    confirm(null);
    samples.current = [];
    latest.current = null;
    smooth.current = null;
    draw(idle);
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
      let ignoreUntil = 0;
      let lastSignal = 0,
        lastFrame = 0,
        candidate = -1,
        repeats = 0,
        valid = false;
      set("on");
      // Keep the previous target through short attacks and boundary jitter.
      timer = window.setInterval(() => {
        if (audio.currentTime < ignoreUntil) return;
        ignoreUntil = 0;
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
        // Only fresh pitch readings can confirm a note. Rest never rearms a hit.
        const g = gate.current;
        const playing = ignoreUntil > 0;
        if (!playing && next && valid && age < 90 && next.index >= 0 && target.current !== -1) {
          if (g.index !== next.index) {
            Object.assign(g, { index: next.index, since: 0, outside: 0, locked: false, visible: false });
            confirm(null);
          }
          const error = Math.abs(next.cents);
          if (error <= limit.current) {
            g.outside = 0;
            g.since ||= now;
            if (!g.visible && now - g.since >= 280) {
              if (!g.locked && audible.current) ignoreUntil = playConfirmation(audio);
              confirm(g.locked ? "held" : "new");
              g.visible = g.locked = true;
            }
          } else {
            g.since = 0;
            g.outside = error >= limit.current + 3 ? g.outside || now : 0;
            if (g.outside && now - g.outside >= 180) g.locked = false;
            if (g.visible) { confirm(null); g.visible = false; }
          }
        } else if (!playing) {
          g.since = g.outside = 0;
          if (g.visible) { confirm(null); g.visible = false; }
        }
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
        } else if (!playing && next && age > 205) {
          latest.current = null;
          smooth.current = null;
          show(null);
        }
        // Rest is visual only. Never pass a neutral sample to the pitch readout.
        const last = history.at(-1);
        const active = !!smooth.current && target.current !== -1;
        const goal = active ? xForCents(smooth.current!.cents) : 50;
        const previous = last?.x ?? 50;
        const rate = active ? 31 : 120;
        const x = goal + (previous - goal) * Math.exp(-Math.min(dt, 40) / rate);
        while (history.length && history[0].at < now - 3200) history.shift();
        history.push({
          at: now,
          x: Math.abs(goal - x) < 0.02 ? goal : x,
          active,
        });
        draw(curve(history, now));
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
    confirmation,
    trace,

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
