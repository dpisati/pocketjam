"use client";
import { Choice, Pair } from "./choice";
import { translator } from "./translate";
import { noteName } from "@/lib/pitch.mjs";
import Backing from "./backing";
import { Drum } from "lucide-react";
import Songs from "./songs";
import { ListMusic } from "lucide-react";
import { levels } from "@/lib/levels.mjs";
import Library from "./library";
import { Settings, BookOpen } from "lucide-react";
import { useEffect } from "react";
import Metro from "./metro";
import { Timer, Guitar } from "lucide-react";
import { useRef, useState } from "react";
import { AudioLines, Mic, CircleHelp, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { instruments } from "@/lib/tuning.mjs";
import Headstock from "./headstock";
import { useTuner, xForCents } from "./use-tuner";
export default function Page() {
  const [light, theme] = useState(false);
  const [precision, adjust] = useState(0);
  useEffect(() => {
    document.documentElement.dataset.theme = light ? "light" : "dark";
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", light ? "#f6faf9" : "#101418");
  }, [light]);
  const [skill, setSkill] = useState(0);
  const [en, setEn] = useState(false);
  const [storageError, warn] = useState(false);
  const prefs = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    try {
      if (localStorage.getItem("pocketjam.instrument") === "1")
        changeInstrument(1);
      theme(localStorage.getItem("pocketjam.theme") === "light");
      adjust(Number(localStorage.getItem("pocketjam.precision")) || 0);
      const level = Number(localStorage.getItem("pocketjam.skill"));
      setSkill([0, 1, 2, 3].includes(level) ? level : 0);
      const chosen = localStorage.getItem("pocketjam.target");
      const count =
        localStorage.getItem("pocketjam.instrument") === "1" ? 6 : 4;
      if (
        chosen !== null &&
        Number.isInteger(+chosen) &&
        +chosen >= -1 &&
        +chosen < count
      )
        select(+chosen);

      setEn(localStorage.getItem("pocketjam.language") === "en");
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
  const [tool, switchTool] = useState(0);
  const metro = tool === 1;
  const {
    manual,
    select,
    trace,
    opacity,
    reading: r,
    status,
    error,
    start,
    stop,
    instrument,
    changeInstrument,
  } = useTuner(tool === 0);

  function savePref(k: string, v: string) {
    try {
      localStorage.setItem("pocketjam." + k, v);
    } catch {
      warn(true);
    }
  }
  function selectString(index: number | null) {
    select(index);
    try {
      if (index === null) localStorage.removeItem("pocketjam.target");
      else localStorage.setItem("pocketjam.target", String(index));
    } catch {
      warn(true);
    }
  }
  const { notes, names, labels } = instruments[instrument];
  const dialog = useRef<HTMLDialogElement>(null);
  const tolerance = precision || [5, 5, 4, 2][skill];
  const active =
      manual === -1 || r?.index === -1 ? null : (manual ?? r?.index ?? null),
    c = r?.cents ?? 0,
    ok = Math.abs(c) <= tolerance,
    on = status === "on",
    waiting = status === "asking";
  return (
    <main className="mx-auto flex flex-col">
      <header className="flex items-center justify-between">
        <h1 className="flex items-center gap-2">
          <AudioLines color="var(--mint)" strokeWidth={2.7} size={26} />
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
          {
            (en
              ? [
                  "Guided tuning, rhythm tips and simplified charts.",
                  "Target frequencies, tempo shortcuts and original charts.",
                  "Tighter tuning, beat intervals and chord counts.",
                  "Fine tuning, subdivision timing and chart diagnostics.",
                ]
              : [
                  "Afinação guiada, dicas de ritmo e cifras simplificadas.",
                  "Frequência alvo, atalhos de BPM e cifras originais.",
                  "Afinação mais precisa, duração do tempo e contagem de acordes.",
                  "Ajuste fino, duração das subdivisões e detalhes da cifra.",
                ])[skill]
          }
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
      </dialog>
      {tool === 4 ? (
        <Backing en={en} />
      ) : tool === 3 ? (
        <Songs skill={skill} en={en} />
      ) : tool === 2 ? (
        <Library skill={skill} en={en} />
      ) : metro ? (
        <Metro skill={skill} en={en} />
      ) : (
        <>
          <div className="gridface">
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
              data-color={r && !ok ? "warn" : "normal"}
            >
              <div className="rail">
                <svg
                  className="trace"
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  aria-hidden
                >
                  <path
                    d={trace}
                    fill="none"
                    stroke="var(--mint)"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>

                <div
                  className="pin"
                  style={{
                    opacity,
                    left: xForCents(c) + "%",
                  }}
                >
                  {!r ? <AudioLines size={24} /> : noteName(r.hz)}
                </div>
              </div>
              <div className="numbers">
                {r ? format(r.hz) : "—"} Hz <span>·</span>{" "}
                {r && active !== null
                  ? (c >= 0.5 ? "+" : "") + Math.round(c)
                  : "—"}{" "}
                cents
                {active !== null && (
                  <>
                    {" "}
                    · {en ? "Target" : "Alvo"} {labels[active]}
                  </>
                )}
              </div>
              <p role="status">
                {t(error) ||
                  (waiting
                    ? t("Permita o acesso ao microfone")
                    : !on
                      ? t("Preparando microfone…")
                      : manual === -1
                        ? t("Selecione uma corda")
                        : r?.index === -1
                          ? t("Fora da faixa do instrumento")
                          : !r
                            ? manual === null
                              ? t("Toque uma corda solta")
                              : `${en ? "Play string " + (notes.length - manual) : "Toque a " + (notes.length - manual) + "ª corda"} · ${format(notes[manual])} Hz`
                            : ok
                              ? t("No tom!")
                              : c < 0
                                ? t("Aperte a corda ↑")
                                : t("Afrouxe a corda ↓"))}
              </p>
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
          <footer>
            {!error && on && (
              <small className="tune-tip">
                {!skill
                  ? en
                    ? "Mute the other strings"
                    : "Abafe as outras cordas"
                  : (active === null
                      ? labels.join(" · ")
                      : format(notes[active]) + " Hz") +
                    (skill > 1 ? " · ±" + tolerance + " cents" : "")}
              </small>
            )}
            {error ? (
              <Button className="retry" onClick={start}>
                <Mic />
                {t("Tentar novamente")}
              </Button>
            ) : (
              <small className="listening">
                <Mic size={15} color={on ? "var(--mint)" : "currentColor"} />
                {on ? t("Ouvindo") : t("Aguardando")}
              </small>
            )}
          </footer>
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
            <p>
              {t(
                "Permita o microfone e toque uma corda solta por vez. Abafe as outras cordas.",
              )}
            </p>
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
      <nav className="tools" aria-label={t("Ferramentas")}>
        <button aria-pressed={tool === 0} onClick={() => switchTool(0)}>
          <Guitar size={17} />
          {t("Afinador")}
        </button>
        <button
          aria-pressed={metro}
          onClick={() => {
            stop();
            switchTool(1);
          }}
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
          <ListMusic size={17} />
          {en ? "Songbook" : "Repertório"}
        </button>
        <button
          aria-pressed={tool === 4}
          onClick={() => {
            stop();
            switchTool(4);
          }}
        >
          <Drum size={17} />
          {en ? "Backing" : "Bases"}
        </button>
      </nav>
    </main>
  );
}
