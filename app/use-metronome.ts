import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { preferences } from "./preferences";
import { initial, play, type Setup } from "./rhythm";

export type Entry = {
  setup: Setup;
  name: string;
  date: number;
  seconds: number;
};
type Data = {
  setup: Setup;
  favorites: Entry[];
  history: Entry[];
  timer: number;
};
const blank: Data = { setup: initial, favorites: [], history: [], timer: 0 };
const key = "pocketjam.metro.v1";

// Beats live outside React state so that only the metronome and its mini
// control render on every pulse, never the tool that is open.
type Pulse = { beat: number; sub: number; seconds: number };
const rest: Pulse = { beat: 0, sub: 0, seconds: 0 };
function createPulse() {
  let value = rest;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set(next: Partial<Pulse>) {
      value = { ...value, ...next };
      listeners.forEach((notify) => notify());
    },
    subscribe(notify: () => void) {
      listeners.add(notify);
      return () => {
        listeners.delete(notify);
      };
    },
  };
}
export const usePulse = ({ pulse }: Metronome) =>
  useSyncExternalStore(pulse.subscribe, pulse.get, () => rest);

export type Metronome = ReturnType<typeof useMetronome>;
// Owned by the app shell, so playback survives switching tools.
export function useMetronome() {
  const [data, set] = useState(blank),
    live = useRef(blank);
  const [running, run] = useState(false),
    [warning, warn] = useState("");
  const [pulse] = useState(createPulse);
  const session = useRef<{
    ctx: AudioContext;
    end: () => void;
    fill: () => void;
    started: number;
  } | null>(null);
  const lookahead = useRef(0.095);
  // Opening a tool can block the page for long enough to miss clicks on slower
  // phones, so queue them further ahead whenever another tool is on screen.
  function background(away: boolean) {
    lookahead.current = away ? 4 : 0.095;
    session.current?.fill();
  }
  function save(p: Partial<Data>) {
    const next = { ...live.current, ...p };
    live.current = next;
    set(next);
    try {
      preferences().setItem(key, JSON.stringify(next));
    } catch {
      warn("Armazenamento indisponível. Alterações apenas nesta sessão.");
    }
  }
  function change(p: Partial<Setup>) {
    save({ setup: { ...live.current.setup, ...p } });
  }
  function stop() {
    const active = session.current;
    if (!active) return;
    session.current = null;
    active.end();
    void active.ctx.close();
    run(false);
    pulse.set({ beat: 0, sub: 0 });
    if (active.started) {
      const duration = Math.max(
        1,
        Math.round((performance.now() - active.started) / 1000),
      );
      pulse.set({ seconds: duration });
      const { setup, history } = live.current;
      save({
        history: [
          { setup, name: "", date: Date.now(), seconds: duration },
          ...history,
        ].slice(0, 100),
      });
    }
  }
  useEffect(() => {
    try {
      const stored = JSON.parse(preferences().getItem(key) || "null");
      if (stored) {
        // Previous versions only stored accents. Keep existing multi-beat selections.
        const migrate = (s: Setup) => {
          if (!s.muted)
            s.muted =
              s.accents.length > 1
                ? Array.from({ length: s.beats }, (_, i) => i).filter(
                    (i) => !s.accents.includes(i),
                  )
                : [];
        };
        migrate(stored.setup);
        for (const row of [...stored.favorites, ...stored.history])
          migrate(row.setup);
        live.current = stored;
        set(stored);
      }
    } catch {
      warn("Não foi possível carregar os estudos.");
    }
    function hide() {
      if (document.hidden) stop();
    }
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      stop();
    };
  }, []);
  async function toggle() {
    if (session.current) {
      stop();
      return;
    }
    try {
      const ctx = new AudioContext({ latencyHint: "interactive" });
      const active = { ctx, started: 0, end: () => {}, fill: () => {} };
      session.current = active;
      run(true);
      pulse.set({ seconds: 0 });
      await ctx.resume();
      if (session.current !== active) return;
      active.started = performance.now();
      const playback = play(
        ctx,
        () => live.current.setup,
        (beat, sub) => pulse.set({ beat, sub }),
        () => lookahead.current,
      );
      active.fill = playback.schedule;
      const t = setInterval(() => {
        const elapsed = Math.floor((performance.now() - active.started) / 1000);
        if (elapsed !== pulse.get().seconds) pulse.set({ seconds: elapsed });
        if (live.current.timer && elapsed >= live.current.timer * 60) stop();
      }, 100);
      active.end = () => {
        playback.end();
        clearInterval(t);
      };
    } catch {
      stop();
      warn("Não foi possível iniciar o áudio. Tente novamente.");
    }
  }
  return {
    data,
    live,
    running,
    warning,
    warn,
    pulse,
    save,
    change,
    stop,
    toggle,
    background,
  };
}
