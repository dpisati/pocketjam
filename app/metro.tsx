"use client";
import { translator } from "./translate";
import { flushSync } from "react-dom";
import { useLayoutEffect, useEffect, useRef, useState } from "react";
import {
  Star,
  History,
  SlidersHorizontal,
  Hand,
  Timer,
  Minus,
  Plus,
  Play,
  Square,
  X,
  Trash2,
  Pencil,
  VolumeX,
  Volume2,
  Music2,
  Clock3,
} from "lucide-react";
import {
  initial,
  patterns,
  limit,
  tapBpm,
  play,
  sounds,
  click,
  type Setup,
} from "./rhythm";
import "./metro.css";
type Entry = { setup: Setup; name: string; date: number; seconds: number };
type Data = {
  setup: Setup;
  favorites: Entry[];
  history: Entry[];
  timer: number;
};
const blank: Data = { setup: initial, favorites: [], history: [], timer: 0 };
const key = "pocketjam.metro.v1";
const clock = (s: number) =>
  [Math.floor(s / 60), Math.floor(s % 60)]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");

const tabs = ["Metrônomo", "Tap tempo", "Favoritos", "Histórico", "Opções"];
const icons = [Timer, Hand, Star, History, SlidersHorizontal];
export default function Metro({ en, skill }: { en: boolean; skill: number }) {
  const t = translator(en);
  const [data, set] = useState(blank),
    live = useRef(blank);
  const [tab, go] = useState(0),
    [modal, open] = useState(""),
    [warning, warn] = useState("");
  const [draft, edit] = useState(initial),
    [name, rename] = useState(""),
    [position, locate] = useState(-1);
  const [running, run] = useState(false),
    [pulse, light] = useState({ beat: 0, sub: 0 }),
    [seconds, tick] = useState(0);
  const [tapCount, count] = useState(0),
    taps = useRef<number[]>([]),
    drag = useRef({ y: 0, bpm: 0 });
  const dialog = useRef<HTMLDialogElement>(null);
  const session = useRef<{
    ctx: AudioContext;
    end: () => void;
    started: number;
  } | null>(null);
  const preview = useRef<AudioContext | null>(null);
  const s = data.setup;
  const favorite = data.favorites.findIndex(
    (e) => JSON.stringify(e.setup) === JSON.stringify(s),
  );
  function save(p: Partial<Data>) {
    const next = { ...live.current, ...p };
    live.current = next;
    set(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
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
    light({ beat: 0, sub: 0 });
    if (active.started) {
      const duration = Math.max(
        1,
        Math.round((performance.now() - active.started) / 1000),
      );
      tick(duration);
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
      const stored = JSON.parse(localStorage.getItem(key) || "null");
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
      if (document.hidden) {
        stop();
        preview.current?.close();
        preview.current = null;
      }
    }
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      stop();
      preview.current?.close();
    };
  }, []);
  const field = useRef<HTMLInputElement>(null);
  function enterTempo() {
    flushSync(() => {
      edit(s);
      open("Definir BPM");
    });
  }
  useLayoutEffect(() => {
    if (modal) {
      dialog.current?.showModal();
      if (modal === "Definir BPM") {
        field.current?.focus();
        field.current?.select();
      }
    } else dialog.current?.close();
  }, [modal]);
  async function start() {
    if (session.current) {
      stop();
      return;
    }
    try {
      const ctx = new AudioContext({ latencyHint: "interactive" });
      const active = { ctx, started: 0, end: () => {} };
      session.current = active;
      run(true);
      tick(0);
      await ctx.resume();
      if (session.current !== active) return;
      active.started = performance.now();
      const finish = play(
        ctx,
        () => live.current.setup,
        (beat, sub) => light({ beat, sub }),
      );
      const t = setInterval(() => {
        const elapsed = Math.floor((performance.now() - active.started) / 1000);
        tick(elapsed);
        if (live.current.timer && elapsed >= live.current.timer * 60) stop();
      }, 100);
      active.end = () => {
        finish();
        clearInterval(t);
      };
    } catch {
      stop();
      warn("Não foi possível iniciar o áudio. Tente novamente.");
    }
  }
  function tap() {
    const bpm = tapBpm(taps.current, performance.now());
    count(taps.current.length);
    if (bpm) change({ bpm });
  }
  function storeName() {
    const entries = data.favorites.slice();
    const entry =
      position < 0
        ? { name, setup: s, seconds: 0, date: Date.now() }
        : entries[position];
    entries.splice(position < 0 ? 0 : position, position < 0 ? 0 : 1, {
      ...entry,
      name: name.trim() || s.bpm + " BPM",
    });
    save({ favorites: entries });
    open("");
  }
  function favoriteForm(index: number) {
    locate(index);
    rename(data.favorites[index]?.name ?? "");
    open(index < 0 ? "Novo favorito" : "Renomear");
  }
  function tempo(delta: number) {
    change({ bpm: limit(live.current.setup.bpm + delta) });
  }
  const entries = tab === 2 ? data.favorites : data.history;
  return (
    <section className="metro">
      {warning && (
        <button onClick={() => warn("")} role="alert">
          {t(warning)}
        </button>
      )}
      {tab === 0 && (
        <>
          <div className="summary">
            <span>
              <Clock3 size={15} />
              {clock(seconds)}
              {data.timer > 0 ? " / " + data.timer + " min" : ""}
            </span>
            <button
              onClick={() => {
                edit(s);
                open("Ritmo");
              }}
            >
              <Music2 size={17} />
              {s.beats} {en ? "beats" : "tempos"} ·{" "}
              {t(patterns[s.division].name)}
              <Pencil size={14} />
            </button>
          </div>
          <div className="beats" data-many={s.beats > 4}>
            {Array.from({ length: s.beats }, (_, i) => (
              <button
                key={i}
                aria-label={
                  (en ? "Beat " : "Tempo ") +
                  (i + 1) +
                  (s.muted.includes(i)
                    ? en
                      ? ", muted"
                      : ", mudo"
                    : en
                      ? ", on"
                      : ", ativo")
                }
                aria-pressed={!s.muted.includes(i)}
                data-accent={s.accents.includes(i) && !s.muted.includes(i)}
                className={running && pulse.beat === i ? "current" : ""}
                onClick={() =>
                  change({
                    muted: s.muted.includes(i)
                      ? s.muted.filter((x) => x !== i)
                      : [...s.muted, i],
                  })
                }
              >
                {i + 1}
                {s.muted.includes(i) && <VolumeX size={14} />}
              </button>
            ))}
          </div>
          <div className="sub">
            {patterns[s.division].times.map((_, i) => (
              <i key={i} className={running && pulse.sub === i ? "lit" : ""} />
            ))}
          </div>
          <div className="tempo">
            <button aria-label={t("Diminuir BPM")} onClick={() => tempo(-1)}>
              <Minus />
            </button>
            <div
              className="wheel"
              role="spinbutton"
              aria-label="BPM"
              aria-valuemin={20}
              aria-valuemax={300}
              aria-valuenow={s.bpm}
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter") enterTempo();
                if (["ArrowUp", "ArrowDown"].includes(e.key))
                  tempo(e.key === "ArrowUp" ? 1 : -1);
              }}
              onWheel={(e) => tempo(Math.sign(e.deltaY))}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                drag.current = { y: e.clientY, bpm: s.bpm };
              }}
              onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId))
                  change({
                    bpm: limit(
                      drag.current.bpm + (drag.current.y - e.clientY) / 5,
                    ),
                  });
              }}
              onClick={(e) => {
                if (Math.abs(drag.current.y - e.clientY) < 5) {
                  const rect = e.currentTarget.getBoundingClientRect(),
                    ratio = (e.clientY - rect.top) / rect.height;
                  if (ratio < 0.3) tempo(-1);
                  else if (ratio > 0.7) tempo(1);
                  else {
                    enterTempo();
                  }
                }
              }}
            >
              <span>{s.bpm > 20 ? s.bpm - 1 : " "}</span>
              <b>{s.bpm}</b>
              <span>{s.bpm < 300 ? s.bpm + 1 : " "}</span>
            </div>
            <button aria-label={t("Aumentar BPM")} onClick={() => tempo(1)}>
              <Plus />
            </button>
          </div>
          <div className="caption">
            BPM ·{" "}
            {s.bpm < 60
              ? "Largo"
              : s.bpm < 76
                ? "Adagio"
                : s.bpm < 108
                  ? "Andante"
                  : s.bpm < 120
                    ? "Moderato"
                    : s.bpm < 168
                      ? "Allegro"
                      : s.bpm < 200
                        ? "Presto"
                        : "Prestissimo"}
            <div className="tempo-tip">
              {skill === 0 ? (
                en ? (
                  "Tap a beat to mute or enable it"
                ) : (
                  "Toque para silenciar ou ativar"
                )
              ) : (
                <>
                  {" "}
                  <button onClick={() => tempo(-5)}>−5</button>
                  {skill === 1
                    ? en
                      ? "Adjust BPM"
                      : "Ajustar BPM"
                    : skill === 2
                      ? Math.round(60000 / s.bpm) + " ms"
                      : patterns[s.division].times
                          .map((v, i, a) =>
                            Math.round((((a[i + 1] ?? 1) - v) * 60000) / s.bpm),
                          )
                          .join(" / ") + " ms"}
                  <button onClick={() => tempo(5)}>+5</button>
                </>
              )}
            </div>
          </div>
        </>
      )}
      {tab === 1 && (
        <>
          <h2>Tap tempo</h2>
          <button className="tap" onClick={tap}>
            <b>{s.bpm}</b>BPM
            <Hand size={32} />
            <span>
              {tapCount === 1 ? t("Toque novamente") : t("Toque no ritmo")}
            </span>
          </button>
        </>
      )}
      {(tab === 2 || tab === 3) && (
        <div className="list">
          <h2>{t(tabs[tab])}</h2>
          {!entries.length && (
            <p>
              {tab === 2
                ? t("Toque na estrela para salvar um ritmo.")
                : t("Ao parar o metrônomo, seu estudo aparecerá aqui.")}
            </p>
          )}
          {entries.map((e, i) => (
            <article key={e.date}>
              <button
                onClick={() => {
                  stop();
                  save({ setup: e.setup });
                  go(0);
                }}
              >
                <strong>{e.setup.bpm} BPM</strong>
                <div>
                  {tab === 2
                    ? e.name
                    : new Date(e.date).toLocaleString(en ? "en-US" : "pt-BR") +
                      " · " +
                      clock(e.seconds)}
                  <small>
                    {e.setup.beats} {en ? "beats" : "tempos"} ·{" "}
                    {t(patterns[e.setup.division].name)} ·{" "}
                    {t(sounds[e.setup.sound])}
                  </small>
                </div>
              </button>
              {tab === 2 && (
                <button
                  aria-label={t("Renomear")}
                  onClick={() => favoriteForm(i)}
                >
                  <Pencil size={16} />
                </button>
              )}
              <button
                aria-label={t("Excluir")}
                onClick={() => {
                  locate(i);
                  open("Excluir registro?");
                }}
              >
                <Trash2 size={17} />
              </button>
            </article>
          ))}
        </div>
      )}
      {tab === 4 && (
        <div className="list option-panel">
          <div className="option-scroll">
            <h2>{t("Opções")}</h2>
            <label>{t("Som das batidas")}</label>
            <div className="choices">
              {sounds.map((sound, i) => (
                <button
                  key={t(sound)}
                  aria-pressed={s.sound === i}
                  onClick={() => {
                    change({ sound: i });
                    if (!running) {
                      const ctx = (preview.current ??= new AudioContext());
                      void ctx.resume();
                      click(ctx, ctx.currentTime + 0.02, live.current.setup, 2);
                    }
                  }}
                >
                  {t(sound)}
                </button>
              ))}
            </div>
            <label>{t("Temporizador")}</label>
            <div className="choices">
              {[0, 1, 3, 5, 10, 15, 20, 30].map((m) => (
                <button
                  key={m}
                  aria-pressed={data.timer === m}
                  onClick={() => save({ timer: m })}
                >
                  {m ? m + " min" : t("Livre")}
                </button>
              ))}
            </div>
            <p>
              {t(
                "Toque nos números das batidas para ativar ou silenciar cada tempo. Arraste o BPM ou toque no número central para digitar.",
              )}
            </p>
          </div>
          <div className="volume-footer">
            {" "}
            <label>
              <Volume2 size={19} />
              Volume · {s.volume}%
            </label>
            <input
              aria-label="Volume"
              type="range"
              min="0"
              max="100"
              style={{ "--fill": s.volume + "%" } as React.CSSProperties}
              value={s.volume}
              onChange={(e) => change({ volume: +e.target.value })}
            />
          </div>
        </div>
      )}
      <div className="transport">
        <button
          aria-label={favorite < 0 ? t("Favoritar") : t("Remover favorito")}
          onClick={() =>
            favorite < 0
              ? favoriteForm(-1)
              : save({
                  favorites: data.favorites.filter((_, i) => i !== favorite),
                })
          }
        >
          <Star
            fill={favorite < 0 ? "none" : "var(--mint)"}
            color={favorite < 0 ? "currentColor" : "var(--mint)"}
          />
        </button>
        <button className="start" onClick={start}>
          {running ? (
            <Square size={17} fill="currentColor" />
          ) : (
            <Play size={18} fill="currentColor" />
          )}
          {running ? t("Parar") : t("Iniciar")}
        </button>
        <button aria-label={t("Som e volume")} onClick={() => go(4)}>
          <Volume2 />
        </button>
      </div>
      <nav>
        {tabs.map((n, i) => {
          const Icon = icons[i];
          return (
            <button
              key={n}
              aria-pressed={tab === i}
              onClick={() => {
                go(i);
                taps.current = [];
                count(0);
              }}
            >
              <Icon size={21} />
              {t(n)}
            </button>
          );
        })}
      </nav>
      <dialog
        className={modal === "Ritmo" ? "rhythm-dialog" : ""}
        ref={dialog}
        onCancel={() => open("")}
      >
        <div className="flex items-center justify-between">
          <h2>{t(modal)}</h2>
          <button aria-label={t("Fechar")} onClick={() => open("")}>
            <X />
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (modal === "Ritmo")
              change({
                beats: draft.beats,
                division: draft.division,
                muted: draft.muted.filter((a) => a < draft.beats),
                accents: draft.accents.filter((a) => a < draft.beats),
              });
            else if (modal === "Definir BPM") change({ bpm: limit(draft.bpm) });
            else if (modal === "Excluir registro?")
              save({
                [tab === 2 ? "favorites" : "history"]: entries.filter(
                  (_, i) => i !== position,
                ),
              });
            else storeName();
            open("");
          }}
        >
          {modal === "Ritmo" ? (
            <div className="rhythm-content">
              <section>
                <label>{t("Batidas por compasso")}</label>
                <div className="counter">
                  <button
                    type="button"
                    aria-label={t("Menos batidas")}
                    onClick={() =>
                      edit({ ...draft, beats: Math.max(1, draft.beats - 1) })
                    }
                  >
                    <Minus />
                  </button>
                  <b>{draft.beats}</b>
                  <button
                    type="button"
                    aria-label={t("Mais batidas")}
                    onClick={() =>
                      edit({ ...draft, beats: Math.min(12, draft.beats + 1) })
                    }
                  >
                    <Plus />
                  </button>
                </div>
              </section>
              <section>
                <label>{t("Divisão do tempo")}</label>
                <div className="choices">
                  {patterns.map((pattern, i) => (
                    <button
                      type="button"
                      key={i}
                      aria-pressed={draft.division === i}
                      onClick={() => edit({ ...draft, division: i })}
                    >
                      <svg width="48" height="20" aria-hidden>
                        {pattern.times.map((v) => (
                          <path
                            key={v}
                            d={`M${24 + (v - pattern.times.at(-1)! / 2) * 46} 4v12`}
                            stroke="currentColor"
                            strokeWidth="4"
                            strokeLinecap="round"
                          />
                        ))}
                      </svg>
                      {t(pattern.name)}
                    </button>
                  ))}
                </div>
              </section>
              <div className="accent-editor">
                <label>{en ? "Accents" : "Acentos"}</label>
                <div>
                  {Array.from({ length: draft.beats }, (_, i) => (
                    <button
                      type="button"
                      key={i}
                      aria-label={
                        (en ? "Accent beat " : "Acentuar tempo ") + (i + 1)
                      }
                      aria-pressed={draft.accents.includes(i)}
                      onClick={() =>
                        edit({
                          ...draft,
                          accents: draft.accents.includes(i)
                            ? draft.accents.filter((n) => n !== i)
                            : [...draft.accents, i],
                        })
                      }
                    >
                      {i + 1}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : modal === "Definir BPM" ? (
            <>
              <input
                ref={field}
                aria-label="BPM"
                className="bpm-field"
                type="text"
                inputMode="numeric"
                enterKeyHint="done"
                autoComplete="off"
                required
                maxLength={3}
                pattern="[0-9]+"
                value={draft.bpm || ""}
                onChange={(e) =>
                  edit({
                    ...draft,
                    bpm: Number(e.target.value.replace(/[^0-9]/g, "")),
                  })
                }
              />
              <small className="range-hint">{t("20 a 300 BPM")}</small>
            </>
          ) : (
            modal !== "Excluir registro?" && (
              <input
                aria-label={t("Nome")}
                maxLength={48}
                placeholder={t("Nome do estudo")}
                value={name}
                onChange={(e) => rename(e.target.value)}
              />
            )
          )}
          <div className="actions">
            <button type="button" onClick={() => open("")}>
              {t("Cancelar")}
            </button>
            <button>
              {modal === "Excluir registro?" ? t("Excluir") : t("Salvar")}
            </button>
          </div>
        </form>
      </dialog>
    </section>
  );
}
