import Youtube from "./youtube";
import { useEffect, useRef, useState } from "react";
import { parts, defaults, ensemble, type Mix } from "./percussion";
import { Minus, Plus, Volume2, VolumeX, Pause, Play } from "lucide-react";
import "./backing.css";
const storage = "pocketjam.backing.v1";
function Roda({ en }: { en: boolean }) {
  const [mix, set] = useState(defaults),
    [step, beat] = useState(-1),
    [playing, run] = useState(false),
    [error, fail] = useState(false);
  const player = useRef<ReturnType<typeof ensemble> | null>(null);
  const busy = useRef(false);
  function change(update: Partial<Mix>) {
    const value = { ...mix, ...update };
    set(value);
    player.current?.update(value);
    try {
      localStorage.setItem(storage, JSON.stringify(value));
    } catch {
      window.dispatchEvent(new Event("storage-failed"));
    }
  }
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storage) || "null");
      if (
        saved?.enabled?.length === parts.length &&
        saved.bpm >= 40 &&
        saved.bpm <= 200
      )
        set(saved);
    } catch {
      window.dispatchEvent(new Event("storage-failed"));
    }
    function visibility() {
      if (document.hidden) {
        player.current?.close();
        player.current = null;
        run(false);
        beat(-1);
      }
    }
    document.addEventListener("visibilitychange", visibility);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      player.current?.close();
      player.current = null;
    };
  }, []);
  async function toggle() {
    if (busy.current) return;
    busy.current = true;
    fail(false);
    try {
      const audio = (player.current ??= ensemble(
        new AudioContext({ latencyHint: "interactive" }),
        mix,
        beat,
      ));
      if (playing) await audio.pause();
      else await audio.resume();
      if (audio === player.current) run(!playing);
    } catch {
      player.current?.close();
      player.current = null;
      fail(true);
      run(false);
    } finally {
      busy.current = false;
    }
  }
  return (
    <>
      <div className="groove">
        <div className="pulse-row">
          {Array.from({ length: 8 }, (_, i) => (
            <i key={i} data-on={playing && Math.floor(step / 4) === i} />
          ))}
        </div>
        <div className="bpm-control">
          <button
            aria-label={en ? "Decrease BPM" : "Diminuir BPM"}
            onClick={() => change({ bpm: Math.max(40, mix.bpm - 1) })}
          >
            <Minus />
          </button>
          <strong>
            {mix.bpm}
            <small>BPM</small>
          </strong>
          <button
            aria-label={en ? "Increase BPM" : "Aumentar BPM"}
            onClick={() => change({ bpm: Math.min(200, mix.bpm + 1) })}
          >
            <Plus />
          </button>
        </div>
        <input
          type="range"
          aria-label="BPM"
          value={mix.bpm}
          min={40}
          max={200}
          onChange={(e) => change({ bpm: +e.target.value })}
        />
      </div>
      <div className="tracks">
        {parts.map(({ pt, en: name, steps }, i) => (
          <button
            key={pt}
            aria-pressed={mix.enabled[i]}
            onClick={() =>
              change({
                enabled: mix.enabled.map((on, n) => (i === n ? !on : on)),
              })
            }
          >
            {mix.enabled[i] ? <Volume2 size={18} /> : <VolumeX size={18} />}
            <b>{en ? name : pt}</b>
            <span aria-hidden>
              {steps.slice(0, 16).map((v, k) => (
                <i
                  key={k}
                  data-on={playing && mix.enabled[i] && step % 16 === k}
                  style={{ height: 4 + v * 4 }}
                />
              ))}
            </span>
          </button>
        ))}
      </div>
      <div className="back-controls">
        {error && (
          <small role="alert">
            {en
              ? "Audio unavailable. Try again."
              : "Áudio indisponível. Tente de novo."}
          </small>
        )}
        <label>
          <Volume2 size={18} /> {mix.volume}%
          <input
            aria-label="Volume"
            type="range"
            value={mix.volume}
            onChange={(e) => change({ volume: +e.target.value })}
          />
        </label>
        <button className="back-play" onClick={toggle}>
          {playing ? (
            <Pause size={19} fill="currentColor" />
          ) : (
            <Play size={19} fill="currentColor" />
          )}
          {playing ? (en ? "Pause" : "Pausar") : en ? "Play" : "Tocar"}
        </button>
      </div>
    </>
  );
}

export default function Backing({ en }: { en: boolean }) {
  const [video, select] = useState(true);
  return (
    <section className="backing">
      <div
        className="base-tabs"
        role="group"
        aria-label={en ? "Source" : "Fonte"}
      >
        <button aria-pressed={video} onClick={() => select(true)}>
          YouTube
        </button>
        <button aria-pressed={!video} onClick={() => select(false)}>
          {en ? "Samba" : "Roda"} <small>Beta</small>
        </button>
      </div>
      {video ? <Youtube en={en} /> : <Roda en={en} />}
    </section>
  );
}
