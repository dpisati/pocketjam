"use client";
import { preferences } from "./preferences";
import "./motion.css";
import { Choice, Pair } from "./choice";
import { translator } from "./translate";
import { noteName } from "@/lib/pitch.mjs";
import Youtube from "./youtube";
import Songs from "./songs";
import { Drum, FileMusic } from "lucide-react";

import { levels } from "@/lib/levels.mjs";
import Library from "./library";
import { Settings, BookOpen } from "lucide-react";
import { useEffect } from "react";
import Metro from "./metro";
import MiniMetro from "./mini-metro";
import { useMetronome } from "./use-metronome";
import { Timer, Guitar } from "lucide-react";
import { useRef, useState } from "react";
import { AudioLines, Mic, CircleHelp, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { instruments } from "@/lib/tuning.mjs";
import Headstock from "./headstock";
import { Confirmation } from "./confirmation";
import { xForCents } from "@/lib/readout.mjs";
import { useTuner } from "./use-tuner";
type Preview = {
  active: number;
  en: boolean;
  choose: (tool: number) => void;
  language: (en: boolean) => void;
};
export default function Studio({ preview }: { preview?: Preview }) {
  const [light, theme] = useState(false);
  const [sound, setSound] = useState(true);
  const [precision, adjust] = useState(0);
  useEffect(() => {
    document.documentElement.dataset.theme = light ? "light" : "dark";
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", light ? "#f6faf9" : "#101418");
  }, [light]);
  const [skill, setSkill] = useState(0);
  const [ownLanguage, setEn] = useState(true);
  const en = preview?.en ?? ownLanguage;
  const [storageError, warn] = useState(false);
  const prefs = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    try {
      if (preferences().getItem("pocketjam.instrument") === "1")
        changeInstrument(1);
      setSound(preferences().getItem("pocketjam.tuningSound") !== "off");
      theme(preferences().getItem("pocketjam.theme") === "light");
      adjust(Number(preferences().getItem("pocketjam.precision")) || 0);
      const level = Number(preferences().getItem("pocketjam.skill"));
      setSkill([0, 1, 2, 3].includes(level) ? level : 0);
      const chosen = preferences().getItem("pocketjam.target");
      const count =
        preferences().getItem("pocketjam.instrument") === "1" ? 6 : 4;
      if (
        chosen !== null &&
        Number.isInteger(+chosen) &&
        +chosen >= -1 &&
        +chosen < count
      )
        select(+chosen);

      setEn(preferences().getItem("pocketjam.language") !== "pt");
    } catch {
      warn(true);
    }
  }, []);
  useEffect(() => {
    function warning() {
      warn(true);
    }
    window.addEventListener("storage-failed", warning);
    return () => window.removeEventListener("storage-failed", warning);
  }, []);
  useEffect(() => {
    document.documentElement.lang = en ? "en" : "pt-BR";
  }, [en]);
  const t = translator(en);
  const format = (n: number) => n.toFixed(1).replace(".", en ? "." : ",");
  const [ownTool, setTool] = useState(0);
  const tool = preview?.active ?? ownTool;
  const metronome = useMetronome();
  const choose = preview?.choose ?? setTool;
  function switchTool(next: number) {
    metronome.background(next !== 1);
    choose(next);
  }
  useEffect(() => {
    if (preview) prefs.current?.close();
  }, [tool]);
  const tolerance = precision || [5, 5, 4, 2][skill];
  const metro = tool === 1;
  // Leaving the metronome while it plays pins the mini control to the header.
  // It then stays there when paused, so playback can resume from any tool.
  const [pinned, pin] = useState(false);
  useEffect(() => {
    if (metro) pin(metronome.running);
  }, [metro, metronome.running]);
  function openMetro() {
    stop();
    switchTool(1);
  }
  const {
    manual,
    select,
    trace,
    confirmation,
    trailing,
    held,

    reading: r,
    status,
    error,
    start,
    stop,
    instrument,
    changeInstrument,
  } = useTuner(!preview && tool === 0, tolerance, sound);

  function savePref(k: string, v: string) {
    try {
      preferences().setItem("pocketjam." + k, v);
    } catch {
      warn(true);
    }
  }
  function selectString(index: number | null) {
    select(index);
    try {
      if (index === null) preferences().removeItem("pocketjam.target");
      else preferences().setItem("pocketjam.target", String(index));
    } catch {
      warn(true);
    }
  }
  const { notes, names, labels } = instruments[instrument];
  const dialog = useRef<HTMLDialogElement>(null);

  const active =
      manual === -1 || r?.index === -1 ? null : (manual ?? r?.index ?? null),
    c = r?.cents ?? 0,
    waiting = status === "asking";
  return (
    <main className="mx-auto flex flex-col">
      <header className="flex items-center justify-between">
        <h1 className="flex items-center gap-2">
          <img width="30" height="30" src="/mark.svg" alt="" />
          PocketJam
        </h1>
        <div className="flex">
          {tool === 0 && (
            <div className="flex">
              <button
                aria-label={t("Reiniciar afinação")}
                onClick={() => selectString(null)}
              >
                <RotateCcw size={19} />
              </button>
              <button
                aria-label={t("Como afinar")}
                onClick={() => dialog.current?.showModal()}
              >
                <CircleHelp size={21} />
              </button>
            </div>
          )}
          {pinned && !metro && (
            <MiniMetro en={en} metronome={metronome} open={openMetro} />
          )}
          <button
            aria-label={en ? "Settings" : "Configurações"}
            onClick={() => prefs.current?.showModal()}
          >
            <Settings size={20} />
          </button>
        </div>
      </header>
      <dialog className="settings" ref={prefs}>
        <div className="flex items-center justify-between">
          <h2>{en ? "Settings" : "Configurações"}</h2>
          <button
            aria-label={en ? "Close" : "Fechar"}
            onClick={() => prefs.current?.close()}
          >
            <X />
          </button>
        </div>
        <Pair
          label={en ? "Language" : "Idioma"}
          value={en ? "en" : "pt"}
          options={[
            ["pt", "Português"],
            ["en", "English"],
          ]}
          onChange={(v) => {
            if (preview) return preview.language(v === "en");
            setEn(v === "en");
            savePref("language", v);
          }}
        />
        <div className="setting-field">
          {en ? "Playing level" : "Nível musical"}
          <Choice
            label={en ? "Playing level" : "Nível musical"}
            value={String(skill)}
            options={levels.map((labels, i) => [String(i), labels[+en]])}
            onChange={(v) => {
              setSkill(+v);
              savePref("skill", v);
            }}
          />
        </div>
        <p>
          {en
            ? "Your level suggests tips and defaults. All tools and chords are available."
            : "Seu nível orienta dicas e ajustes iniciais. Todas as ferramentas e acordes estão disponíveis."}
        </p>
        <Pair
          label={en ? "Theme" : "Tema"}
          value={light ? "light" : "dark"}
          options={[
            ["dark", en ? "Dark" : "Escuro"],
            ["light", en ? "Light" : "Claro"],
          ]}
          onChange={(v) => {
            theme(v === "light");
            savePref("theme", v);
          }}
        />
        <div className="setting-field">
          {en ? "Tuning tolerance" : "Tolerância do afinador"}
          <Choice
            label={en ? "Tuning tolerance" : "Tolerância do afinador"}
            value={String(precision)}
            options={[
              [
                "0",
                (en ? "Profile" : "Perfil") +
                  " · ±" +
                  [5, 5, 4, 2][skill] +
                  " cents",
              ],
              ...[2, 4, 5, 10].map((n): [string, string] => [
                String(n),
                "±" + n + " cents",
              ]),
            ]}
            onChange={(v) => {
              adjust(+v);
              savePref("precision", v);
            }}
          />
        </div>
        <Pair
          label={en ? "In-tune sound" : "Som ao afinar"}
          value={sound ? "on" : "off"}
          options={[
            ["on", en ? "On" : "Ligado"],
            ["off", en ? "Off" : "Desligado"],
          ]}
          onChange={(value) => {
            setSound(value === "on");
            savePref("tuningSound", value);
          }}
        />
      </dialog>
      {tool === 4 ? (
        <Songs en={en} skill={skill} />
      ) : tool === 3 ? (
        <Youtube en={en} />
      ) : tool === 2 ? (
        <Library en={en} />
      ) : metro ? (
        <Metro en={en} metronome={metronome} />
      ) : (
        <>
          <div className="gridface" data-mic={status}>
            <section className="top flex items-center justify-between">
              <Choice
                className="instrument-picker"
                label={t("Instrumento")}
                value={String(instrument)}
                options={instruments.map((v, i) => [String(i), t(v.name)])}
                onChange={(v) => {
                  if (+v === instrument) return;
                  changeInstrument(+v);
                  selectString(null);
                  savePref("instrument", v);
                }}
              />
              <button
                role="switch"
                aria-label="Auto"
                aria-checked={manual === null}
                onClick={() =>
                  selectString(manual === null ? (active ?? -1) : null)
                }
              >
                Auto
                <i />
              </button>
            </section>
            <section
              className="meter text-center"
              data-color={
                confirmation && r && !trailing
                  ? "confirmed"
                  : r
                    ? "warn"
                    : "normal"
              }
              data-held={held}
              data-zone={
                !r || active === null
                  ? "idle"
                  : Math.abs(c) <= tolerance
                    ? "inside"
                    : Math.abs(c) <= tolerance + 10
                      ? "close"
                      : "far"
              }
              data-side={
                !r || active === null || Math.abs(c) <= tolerance
                  ? ""
                  : c < 0
                    ? "flat"
                    : "sharp"
              }
            >
              <div className="rail">
                <div
                  className="target-band"
                  style={{ width: 2 * (xForCents(tolerance) - 50) + "%" }}
                >
                  <span>±{tolerance} cents</span>
                </div>
                <svg
                  className="trace"
                  data-rest={!r}
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  aria-hidden
                >
                  <defs>
                    <linearGradient
                      id="historyInk"
                      gradientUnits="userSpaceOnUse"
                      x1="0"
                      y1="100"
                      x2="0"
                      y2="0"
                    >
                      {trace.changes.map(({ offset, active }, i) => (
                        <stop
                          key={i}
                          offset={offset}
                          stopColor={
                            active ? "var(--trace-ink)" : "var(--rest-ink)"
                          }
                        />
                      ))}
                    </linearGradient>
                    <linearGradient
                      id="historyFade"
                      gradientUnits="userSpaceOnUse"
                      x1="0"
                      y1="100"
                      x2="0"
                      y2="0"
                    >
                      <stop stopColor="white" stopOpacity=".15" />
                      <stop offset="1" stopColor="white" />
                    </linearGradient>
                    <mask
                      id="ageMask"
                      maskUnits="userSpaceOnUse"
                      x="-4"
                      y="-4"
                      width="108"
                      height="108"
                    >
                      <rect
                        x="-4"
                        y="-4"
                        width="108"
                        height="108"
                        fill="url(#historyFade)"
                      />
                    </mask>
                  </defs>
                  <path
                    mask="url(#ageMask)"
                    d={trace.path}
                    fill="none"
                    stroke="url(#historyInk)"
                    strokeWidth="2.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>

                <div
                  className="pin"
                  data-trailing={trailing}
                  style={{
                    left: trace.x + "%",
                  }}
                >
                  {!r ? <AudioLines size={24} /> : noteName(r.hz)}
                  {confirmation && (
                    <Confirmation burst={confirmation === "new"} />
                  )}
                </div>
              </div>
              <div className="numbers">
                {r ? format(r.hz) : "—"} Hz <span>·</span>{" "}
                {r && active !== null
                  ? (c >= 0.5 ? "+" : "") + Math.round(c)
                  : "—"}{" "}
                cents
                {" · "}
                {en ? "Target" : "Alvo"}{" "}
                {active === null ? "—" : labels[active]}
              </div>
              {r && active !== null && !error && !waiting && (
                <div
                  className="advice"
                  role="status"
                  data-tuned={Math.abs(c) <= tolerance}
                >
                  {Math.abs(c) <= tolerance
                    ? en
                      ? "In tune"
                      : "Afinada"
                    : c < 0
                      ? en
                        ? "Too low · tighten"
                        : "Baixa · aperte"
                      : en
                        ? "Too high · loosen"
                        : "Alta · afrouxe"}
                </div>
              )}
              {(error || waiting) && (
                <div className="mic-overlay" role="status">
                  {t(error || "Permita o acesso ao microfone")}
                  {error && (
                    <Button className="retry" onClick={start}>
                      <Mic />
                      {t("Tentar novamente")}
                    </Button>
                  )}
                </div>
              )}
            </section>
          </div>
          <section className={instrument ? "instrument guitar" : "instrument"}>
            <Headstock active={active} guitar={!!instrument} />
            {names.map((n, i) => (
              <button
                key={i}
                aria-label={
                  en
                    ? `String ${notes.length - i}, ${labels[i]}`
                    : `${notes.length - i}ª corda, ${n} ${labels[i]}`
                }
                aria-pressed={active === i}
                className={`string s${i}`}
                onClick={() => selectString(i)}
              >
                <strong>{en ? labels[i][0] : n}</strong>
                <small>{labels[i]}</small>
              </button>
            ))}
          </section>
          <dialog ref={dialog}>
            <div className="flex items-center justify-between">
              <h2>{t("Como afinar")}</h2>
              <button
                aria-label={t("Fechar")}
                onClick={() => dialog.current?.close()}
              >
                <X />
              </button>
            </div>
            <p>{t("Permita o microfone e toque uma corda solta por vez.")}</p>
            <p>
              {t(
                "A linha central é o alvo. O traçado mostra os últimos 3,2 segundos, com a leitura mais recente no topo. O modo automático escolhe a nota mais próxima. Se a corda estiver muito desafinada, toque na nota ao lado da tarraxa para fixá-la.",
              )}
            </p>
            {notes.map((f, i) => (
              <div key={i} className="flex justify-between">
                <b>
                  {notes.length - i}
                  {en ? "" : "ª"} · {en ? labels[i][0] : names[i]} ({labels[i]})
                </b>
                {format(f)} Hz
              </div>
            ))}
            <p>
              {t(
                "Ajuste a tarraxa aos poucos até o marcador ficar no centro. A tolerância é de 5 cents. Use ↺ para reiniciar.",
              ).replace("5 cents", tolerance + " cents")}
            </p>
            <small>{t("O áudio é processado só neste aparelho.")}</small>
          </dialog>
        </>
      )}
      {storageError && (
        <button
          role="alert"
          className="storage-warning"
          onClick={() => warn(false)}
        >
          {en
            ? "Preferences not saved. Check browser storage."
            : "Preferências não salvas. Confira o armazenamento do navegador."}{" "}
          ×
        </button>
      )}
      <nav
        className="tools"
        aria-label={t("Ferramentas")}
        style={
          {
            "--active-offset": tool * 20 + "%",
            "--tool-width": "20%",
          } as React.CSSProperties
        }
      >
        <button aria-pressed={tool === 0} onClick={() => switchTool(0)}>
          <Guitar size={17} />
          {t("Afinador")}
        </button>
        <button
          aria-pressed={metro}
          onClick={openMetro}
        >
          <Timer size={17} />
          {t("Metrônomo")}
        </button>
        <button
          aria-pressed={tool === 2}
          onClick={() => {
            stop();
            switchTool(2);
          }}
        >
          <BookOpen size={17} />
          {en ? "Chords" : "Acordes"}
        </button>
        <button
          aria-pressed={tool === 3}
          onClick={() => {
            stop();
            switchTool(3);
          }}
        >
          <Drum size={17} />
          {en ? "Backing" : "Bases"}
        </button>
        <button
          aria-pressed={tool === 4}
          onClick={() => {
            stop();
            switchTool(4);
          }}
        >
          <FileMusic size={17} />
          {en ? "Songbook" : "Repertório"}
        </button>
      </nav>
    </main>
  );
}
