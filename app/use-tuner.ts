import { useEffect, useRef, useState } from "react";
import { detect, measure, followDecay, clearOfChirp } from "@/lib/pitch.mjs";
import { createTracker } from "@/lib/tracker.mjs";
import { instruments } from "@/lib/tuning.mjs";
import { createReadout, xForCents } from "@/lib/readout.mjs";
type Sample = { at: number; x: number; active: boolean };
type Trail = {
  path: string;
  x: number;
  changes: { offset: number; active: boolean }[];
};
// Keep the last note on screen while the player reaches for the peg.
const HOLD = 2600;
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
    ping.onended = () => {
      ping.disconnect();
      gain.disconnect();
    };
    ping.start(start);
    ping.stop(start + 0.1);
    // Check for speaker bleed through the analyser window containing its tail.
    return start + 0.18;
  } catch {
    return 0; // An unavailable output must not interrupt input processing.
  }
}

export function useTuner(enabled: boolean, tolerance: number, sound: boolean) {
  const audible = useRef(sound);
  useEffect(() => {
    audible.current = sound;
  }, [sound]);
  const limit = useRef(tolerance);
  useEffect(() => {
    limit.current = tolerance;
  }, [tolerance]);
  const [confirmation, confirm] = useState<"new" | "held" | null>(null);
  // This latch affects the drawn check only, never the pitch or audio gate.
  const latch = useRef<{
    at: number;
    index: number;
    badge: "new" | "held";
  } | null>(null);
  const [trailing, trail] = useState(false);
  const [held, hold] = useState(false);
  const [tracker] = useState(createTracker);

  const busy = useRef(false),
    samples = useRef<Sample[]>([]);
  const [trace, draw] = useState<Trail>(idle);
  type Reading = { hz: number; index: number; cents: number };
  const latest = useRef<Reading | null>(null),
    smooth = useRef<Reading | null>(null);
  function clearTrace() {
    tracker.reset();
    latch.current = null;
    trail(false);
    hold(false);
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
      analyser.fftSize = audio.sampleRate > 60000 ? 16384 : 8192;
      audio.createMediaStreamSource(input).connect(analyser);
      const historyBuffer = new Float32Array(analyser.fftSize);
      // Keep attacks fast but use the full spectrum to resolve quiet tails.
      const data = historyBuffer.subarray(-historyBuffer.length / 4);

      let anchor: Reading | null = null;
      const filter = createReadout();
      let guardUntil = 0,
        lastSignal = 0,
        lastFrame = 0,
        valid = false;
      let lastAudio = -1;
      const signature = new Float32Array(16);
      set("on");
      timer = window.setInterval(() => {
        const clock = audio.currentTime;
        const guarding = clock < guardUntil && audio.state === "running";
        if (!guarding) guardUntil = 0;
        analyser.getFloatTimeDomainData(historyBuffer);
        const now = performance.now();
        // Some browsers keep handing out the same frame when capture stalls.
        let changed = false;
        for (let i = 0; i < signature.length; i++) {
          const v = data[i * 97];
          if (signature[i] !== v) changed = true;
          signature[i] = v;
        }
        const fresh = changed && clock > lastAudio && audio.state === "running";
        lastAudio = clock;
        const framePitch = fresh
          ? detect(
              data,
              audio.sampleRate,
              instruments[tuning.current].notes,
              historyBuffer,
            )
          : null;
        if (
          guarding &&
          (!framePitch ||
            framePitch.confidence < 0.95 ||
            !clearOfChirp(data, audio.sampleRate, framePitch.hz))
        )
          return;
        const { reading, badge, hit } = tracker.push(
          framePitch,
          instruments[tuning.current].notes,
          target.current,
          limit.current,
          now,
        );

        if (!latest.current || now - lastSignal >= 205) {
          // A new pluck must not glide in from the note that was left on screen.
          anchor = null;
          smooth.current = null;
        }
        const weak =
          fresh &&
          (!reading ||
            (framePitch &&
              framePitch.confidence < 0.95 &&
              reading.index === anchor?.index)) &&
          anchor &&
          latest.current &&
          now - lastSignal < 205
            ? followDecay(
                historyBuffer,
                audio.sampleRate,
                anchor.hz,
              )
            : null;
        const display =
          weak && anchor
            ? measure(weak, instruments[tuning.current].notes, anchor.index)
            : reading;
        valid = !!display;
        if (display) {
          latest.current = filter(display, now);
          if (
            reading &&
            (!anchor ||
              anchor.index !== reading.index ||
              (framePitch && framePitch.confidence >= 0.95))
          )
            anchor = latest.current;
          // Follow small peg movements even below the attack threshold.
          // Only the independent attack tracker can switch targets or confirm.
          if (weak && !reading && anchor) anchor = latest.current;
          lastSignal = now;
        }
        const reliable =
          reading && badge && Math.abs(reading.cents) <= limit.current + 1;
        if (reliable) {
          // Restoring an interrupted check must never replay the burst.
          const visual = hit ? "new" : (latch.current?.badge ?? "held");
          latch.current = { at: now, index: reading.index, badge: visual };
          trail(false);
          confirm(visual);
        } else {
          const prior = latch.current;
          const notes = instruments[tuning.current].notes;
          const raw = framePitch ? measure(framePitch.hz, notes) : null;
          // Truncated windows at release can be several cents off.
          // A new note cancels immediately. For marginal detections wait
          // for corroboration on the next frame, never extend the latch.
          const changed =
            raw &&
            prior &&
            Math.abs(raw.cents) < 265 &&
            raw.index !== prior.index;
          const off =
            raw &&
            prior &&
            raw.index === prior.index &&
            Math.abs(raw.cents) > limit.current + 1;
          if (
            prior &&
            (now - prior.at >= 940 ||
              changed ||
              (weak &&
                display &&
                Math.abs(display.cents) > limit.current + 3) ||
              (off &&
                ((framePitch?.confidence ?? 0) >= 0.97 || now - prior.at > 55)))
          ) {
            latch.current = null;
          }
          const keep = latch.current;
          trail(!!keep && now - keep.at > 205);
          confirm(keep?.badge ?? null);
        }
        if (hit && audible.current) guardUntil = playConfirmation(audio);
      }, 32);
      function render() {
        const now = performance.now(),
          dt = now - lastFrame;
        lastFrame = now;
        if (latch.current && now - latch.current.at >= 940) {
          latch.current = null;
          trail(false);
          confirm(null);
        }
        const history = samples.current;
        const next = latest.current;
        const age = now - lastSignal;
        const playing = guardUntil > 0;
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
          hold(false);
          show(point);
        } else if (!playing && next && age > HOLD) {
          latest.current = null;
          smooth.current = null;
          hold(false);
          show(null);
        } else if (!playing && next && age > 205) hold(true);
        // Rest is visual only. Never pass a neutral sample to the pitch readout.
        const last = history.at(-1);
        const active = !!smooth.current && target.current !== -1;
        const resting = !active && !!latest.current && target.current !== -1;
        const goal = active
          ? xForCents(smooth.current!.cents)
          : resting
            ? (last?.x ?? 50)
            : 50;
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
    trailing,
    held,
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
