import { Pause, Play } from "lucide-react";
import { usePulse, type Metronome } from "./use-metronome";
import "./mini-metro.css";

export default function MiniMetro({
  en,
  metronome,
  open,
}: {
  en: boolean;
  metronome: Metronome;
  open: () => void;
}) {
  const { beat, sub } = usePulse(metronome);
  const { running, toggle } = metronome;
  const { bpm, accents, muted } = metronome.data.setup;
  return (
    <div
      className="mini-metro"
      role="group"
      aria-label={en ? "Mini metronome" : "Mini metrônomo"}
      data-running={running}
    >
      <button
        aria-label={
          running
            ? en
              ? "Pause metronome"
              : "Pausar metrônomo"
            : en
              ? "Play metronome"
              : "Tocar metrônomo"
        }
        onClick={toggle}
      >
        {running ? (
          <Pause size={17} fill="currentColor" strokeWidth={0} />
        ) : (
          <Play size={16} fill="currentColor" />
        )}
      </button>
      <button
        aria-label={
          en ? `Open metronome, ${bpm} BPM` : `Abrir metrônomo, ${bpm} BPM`
        }
        onClick={open}
      >
        <b>{bpm}</b>
        <i
          key={beat}
          data-lit={running && sub === 0 && !muted.includes(beat)}
          data-accent={accents.includes(beat)}
        />
      </button>
    </div>
  );
}
