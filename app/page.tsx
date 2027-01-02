"use client";
import { useState, useEffect, useRef } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  FileMusic,
  Guitar,
  Timer,
  BookOpen,
  Drum,
  Smartphone,
  WifiOff,
  ShieldCheck,
} from "lucide-react";
import "./landing.css";
import "./platforms.css";
import Platforms from "./platforms";
import Demo from "./demo";
import { Accordion } from "radix-ui";
import { ChevronDown } from "lucide-react";
const tools = [
  [
    Guitar,
    "Afinador",
    "Tuner",
    "Toque uma corda do cavaquinho ou violão. Veja a nota, a frequência e o caminho até o centro da afinação.",
    "Pluck a cavaquinho or guitar string. Follow the pitch trace and frequency until the note is in tune.",
  ],
  [
    Timer,
    "Metrônomo",
    "Metronome",
    "Marque o andamento com o dedo. Escolha a subdivisão e silencie tempos para praticar o pulso interno.",
    "Tap the tempo, set subdivisions and mute beats to practice keeping time.",
  ],
  [
    BookOpen,
    "Acordes",
    "Chords",
    "Consulte 264 acordes de cavaquinho e pratique 92 exercícios em ordem de dificuldade. Deslize para a esquerda para avançar.",
    "Explore 264 cavaquinho chords and work through 92 exercises by difficulty. Swipe left for the next one.",
  ],
  [
    Drum,
    "Bases",
    "Backing",
    "Escolha entre dez bases de samba no YouTube, de 60 a 110 BPM. Confira o andamento e o canal antes de abrir o vídeo.",
    "Choose from ten samba backing tracks on YouTube, from 60 to 110 BPM. Check the tempo and channel before opening a video.",
  ],
  [
    FileMusic,
    "Repertório",
    "Songbook",
    "Abra uma cifra em PDF ou texto. Toque num acorde para ver a posição e ajuste a rolagem automática para tocar sem parar.",
    "Read a PDF or text chart. Tap a chord to see the fingering and set the scrolling speed to keep both hands on your instrument.",
  ],
] as const;
// Keep each wave group as a static texture. Animating individual SVG paths
// would force layout on every frame, even while reading the sections below.
function Waves({ background = false }) {
  const kind = background ? "backlines" : "soundscape";
  const count = background ? 3 : 9;
  return (
    <div className={kind} aria-hidden="true">
      {[0, 1, 2].map((group) => {
        const id = kind + group;
        return (
          <div
            key={id}
            className="wave-layer"
            style={{ animationDelay: `-${group * (background ? 1.8 : 2.1)}s` }}
          >
            <svg viewBox={background ? "0 100 1100 400" : "0 0 600 420"}>
              <defs>
                <linearGradient
                  id={id}
                  gradientUnits="userSpaceOnUse"
                  x2={background ? 1100 : 600}
                >
                  <stop stopColor="currentColor" stopOpacity="0" />
                  <stop
                    offset={background ? ".2" : ".23"}
                    stopColor="currentColor"
                    stopOpacity={background ? ".33" : "1"}
                  />
                  <stop
                    offset={background ? ".52" : ".78"}
                    stopColor="currentColor"
                  />
                  <stop offset="1" stopColor="currentColor" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                fill="none"
                stroke={`url(#${id})`}
                strokeWidth={background ? 1.1 : 0.9}
                d={Array.from(
                  {
                    length: Math.min(
                      count,
                      (background ? 9 : 26) - group * count,
                    ),
                  },
                  (_, j) => {
                    const i = group * count + j;
                    return background
                      ? `M-80 ${330 + i * 18} C130 ${95 - i * 15} 340 ${670 + i * 12} 585 ${325 + i * 6} S925 ${90 + i * 16} 1200 315`
                      : `M-20 ${180 + i * 3} C110 ${-160 + i * 25} 148 ${600 - i * 11} 300 205 S490 ${-80 + i * 25} 620 ${210 - i * 4}`;
                  },
                ).join(" ")}
              />
            </svg>
          </div>
        );
      })}
    </div>
  );
}

type Install = Event & { prompt: () => Promise<void> };
export default function Landing() {
  const [en, set] = useState(true),
    [tab, choose] = useState(0),
    [install, offer] = useState<Install>();
  const t = (pt: string, english: string) => (en ? english : pt);
  useEffect(() => {
    if (
      matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone
    ) {
      location.replace("/app");
      return;
    }
    try {
      set(localStorage.getItem("pocketjam.language") !== "pt");
    } catch {}
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    function available(e: Event) {
      e.preventDefault();
      offer(e as Install);
    }
    window.addEventListener("beforeinstallprompt", available);
    return () => window.removeEventListener("beforeinstallprompt", available);
  }, []);
  useEffect(() => {
    document.documentElement.lang = en ? "en" : "pt-BR";
  }, [en]);
  useEffect(() => {
    function sync() {
      try {
        set(localStorage.getItem("pocketjam.language") !== "pt");
      } catch {}
    }
    window.addEventListener("pageshow", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("pageshow", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const frame = useRef<HTMLIFrameElement>(null);
  const [visited, visit] = useState(false);
  function language(value: boolean) {
    set(value);
    try {
      localStorage.setItem("pocketjam.language", value ? "en" : "pt");
    } catch {}
  }
  useEffect(() => {
    if (tab) visit(true);
    function sync() {
      frame.current?.contentWindow?.postMessage(
        { type: "pj-display", tool: tab, en },
        location.origin,
      );
    }
    function receive(e: MessageEvent) {
      if (
        !frame.current ||
        e.source !== frame.current.contentWindow ||
        e.origin !== location.origin
      )
        return;
      if (e.data?.type === "pj-ready") sync();
      if (e.data?.type === "pj-language" && typeof e.data.en === "boolean")
        language(e.data.en);
      if (
        e.data?.type === "pj-tool" &&
        Number.isInteger(e.data.tool) &&
        tools[e.data.tool]
      ) {
        if (e.data.tool === 0)
          requestAnimationFrame(() =>
            document
              .querySelector<HTMLButtonElement>(".demo-tabs button")
              ?.focus({ preventScroll: true }),
          );
        choose(e.data.tool);
      }
    }
    window.addEventListener("message", receive);
    sync();
    return () => window.removeEventListener("message", receive);
  }, [tab, en, visited]);
  useEffect(() => {
    const child = frame.current;
    if (!child) return;
    const fit = () => {
      const width = child.parentElement!.getBoundingClientRect().width;
      child.style.transform = "scale(" + width / 330 + ")";
    };
    const observer = new ResizeObserver(fit);
    observer.observe(child.parentElement!);
    fit();
    return () => observer.disconnect();
  }, [visited]);
  const open = t("Abrir app", "Open app");
  return (
    <div className="promo">
      <div className="wrap">
        <div className="topline">
          <a href="/" className="word">
            <img width="34" height="34" src="/mark.svg" alt="" />
            PocketJam
          </a>
          <a className="aboutlink" href="#features">
            {t("Recursos", "Features")}
          </a>
          <a className="aboutlink" href="#install">
            {t("Como instalar", "Installation")}
          </a>
          <a className="aboutlink" href="#faq">
            FAQ
          </a>
          <a className="aboutlink" href="#story">
            {t("Sobre mim", "About me")}
          </a>
          <div
            className="lang-pair"
            role="group"
            aria-label={t("Idioma", "Language")}
          >
            {["EN", "PT"].map((v) => {
              const i = v === "EN";
              return (
                <button
                  key={v}
                  lang={i ? "en" : "pt-BR"}
                  aria-label={i ? "English" : "Português (Brasil)"}
                  aria-pressed={en === i}
                  onClick={() => language(i)}
                >
                  {i ? (
                    <svg
                      viewBox="0 0 28 20"
                      preserveAspectRatio="xMidYMid slice"
                      aria-hidden="true"
                    >
                      <rect width="28" height="20" fill="white" />
                      <path
                        d="M0 0.77H28M0 3.85H28M0 6.92H28M0 10H28M0 13.08H28M0 16.15H28M0 19.23H28"
                        stroke="#b22234"
                        strokeWidth="1.54"
                      />
                      <rect width="12" height="10.77" fill="#3c3b6e" />
                      <path
                        d="M1 2H11M1 5H11M1 8H11"
                        stroke="white"
                        strokeDasharray="1 2"
                      />
                    </svg>
                  ) : (
                    <svg
                      viewBox="0 0 28 20"
                      preserveAspectRatio="xMidYMid slice"
                      aria-hidden="true"
                    >
                      <rect width="28" height="20" fill="#009739" />
                      <path d="M2 10 14 2 26 10 14 18Z" fill="#ffdf00" />
                      <circle cx="14" cy="10" r="5" fill="#002776" />
                      <path
                        d="M9.3 8.5Q15 8.2 18.5 12"
                        stroke="white"
                        fill="none"
                      />
                    </svg>
                  )}
                  {v}
                </button>
              );
            })}
          </div>
          <a href="/app">
            {open}
            <ArrowUpRight />
          </a>
        </div>
        <div className="showcase">
          <Waves background />
          <div className="intro">
            <div className="kicker">
              <i />
              {t("Cavaquinho & violão", "Cavaquinho & guitar")}
            </div>
            <h1>
              {t("Afinou?", "In tune?")}
              <br />
              <em>{t("Bora tocar.", "Let’s play.")}</em>
            </h1>
            <p>
              {t(
                "Afine seu instrumento, pratique quadradinhos e acompanhe as cifras no seu ritmo.",
                "Tune up, practise chord changes and follow along with a songbook that scrolls at your pace.",
              )}
            </p>
            <div className="actions">
              <a className="launch" href="/app">
                {open}
                <ArrowRight />
              </a>
              <a href="#install">
                <Smartphone />
                {t("Instalar", "Install")}
              </a>
            </div>
          </div>
          <div className="stage">
            <Waves />
            <div className="phone">
              <span className="sidekeys" aria-hidden />
              <div className="glass">
                {" "}
                <div className="screen">
                  {" "}
                  {tab === 0 && (
                    <>
                      <img
                        className="device"
                        width="390"
                        height="844"
                        src={en ? "/en0.webp?v=42" : "/pt0.webp?v=42"}
                        alt={tools[0][en ? 2 : 1]}
                      />
                      <Demo en={en} />
                      <div
                        className="demo-tabs"
                        role="group"
                        aria-label={t(
                          "Ferramentas da demonstração",
                          "Demo tools",
                        )}
                      >
                        {tools.map(([, pt, english], i) => (
                          <button
                            key={pt}
                            aria-label={t(pt, english)}
                            aria-pressed={i === 0}
                            onClick={() => choose(i)}
                          />
                        ))}
                      </div>
                    </>
                  )}
                  {visited && (
                    <iframe
                      ref={frame}
                      className="live-screen"
                      hidden={!tab}
                      src="/preview"
                      title={t("Experimente o PocketJam", "Try PocketJam")}
                      allow="microphone 'none'; camera 'none'"
                    />
                  )}
                </div>{" "}
              </div>
            </div>{" "}
          </div>
          <div className="preview">
            <div
              role="group"
              aria-label={t("Conheça as ferramentas", "Explore tools")}
            >
              {tools.map(([Icon, pt, english], i) => (
                <button
                  key={pt}
                  aria-pressed={i === tab}
                  onClick={() => choose(i)}
                >
                  <Icon />
                  {t(pt, english)}
                </button>
              ))}
            </div>
            <p aria-live="polite">{tools[tab][en ? 4 : 3]}</p>
          </div>
        </div>

        <section id="features">
          <div>
            <div className="kicker">{t("Recursos", "Features")}</div>
            <h2>
              {t(
                "Cinco ferramentas para praticar.",
                "Five tools for practice.",
              )}
            </h2>
            <p>
              {t(
                "Comece com um quadradinho, encontre uma música e toque no seu ritmo. No Repertório, os acordes ficam no topo e a velocidade de rolagem fica ao alcance do polegar.",
                "Start with a chord change, then try it in a song. The songbook puts the chords at the top and the speed control within reach of your thumb.",
              )}
            </p>
            <a className="launch" href="/app">
              {open}
              <ArrowRight />
            </a>
          </div>
          <div className="features">
            {tools.map(([Icon, pt, english, copy, text]) => (
              <div key={pt}>
                <Icon />
                <div>
                  <b>{t(pt, english)}</b>
                  <p>{t(copy, text)}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
        <section id="practice">
          <div className="kicker">{t("Como usar", "Getting started")}</div>
          <h2>
            {t("Um treino em três passos.", "A three-step practice session.")}
          </h2>
          <div>
            {[
              [
                t("Afine", "Tune up"),
                t(
                  "Escolha o instrumento e permita o microfone. Toque uma corda por vez até a linha chegar ao centro.",
                  "Choose your instrument and allow microphone access. Play one string at a time until the line reaches the center.",
                ),
              ],
              [
                t("Pratique a troca", "Practice changes"),
                t(
                  "Abra Acordes, escolha Quadradinhos e comece pelo de Dó. Passe pelas quatro posições devagar.",
                  "In Chords, open Turnarounds and start in C major. Move slowly through the four shapes.",
                ),
              ],
              [
                t("Entre no ritmo", "Find your groove"),
                t(
                  "Em Bases, abra o vídeo de 70 BPM no YouTube. Quando as trocas ficarem confortáveis, experimente o de 80 BPM.",
                  "In Backing, open the 70 BPM track on YouTube. Once the changes feel comfortable, try the 80 BPM track.",
                ),
              ],
            ].map(([title, text], i) => (
              <article key={title}>
                <small>0{i + 1}</small>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>
        <section id="install">
          <div>
            <h2>{t("Como instalar", "How to install")}</h2>
            <p>
              {en ? (
                <>
                  PocketJam runs in your browser. On your phone,{" "}
                  <a href="/app">open PocketJam</a> and follow the steps below.
                </>
              ) : (
                <>
                  O PocketJam funciona no navegador. No celular,{" "}
                  <a href="/app">abra o PocketJam</a> e siga os passos abaixo.
                </>
              )}
            </p>
            {install && (
              <button
                className="launch"
                onClick={() => {
                  install.prompt().catch(() => {});
                  offer(undefined);
                }}
              >
                {t("Instalar agora", "Install now")}
                <ArrowRight />
              </button>
            )}
          </div>
          <Platforms en={en} />{" "}
        </section>

        <section id="faq">
          <div>
            <div className="kicker">FAQ</div>
            <h2>{t("Dúvidas frequentes", "Frequently asked questions")}</h2>
          </div>
          <Accordion.Root type="single" collapsible className="questions">
            {[
              [
                t("O microfone fica gravando?", "Is my microphone recorded?"),
                t(
                  "O afinador analisa o som no aparelho e descarta o áudio. Ao sair do afinador, o microfone é liberado.",
                  "The tuner analyzes sound on your device and discards the audio. Leaving the tuner releases the microphone.",
                ),
              ],
              [
                t("Preciso criar uma conta?", "Do I need an account?"),
                t(
                  "Não. Ajustes e favoritos do metrônomo ficam neste navegador. Limpar os dados do site apaga essas informações.",
                  "No. Settings and metronome favorites stay in this browser. Clearing site data removes them.",
                ),
              ],
              [
                t("O que funciona offline?", "What works offline?"),
                t(
                  "O afinador, o metrônomo, os acordes e a lista de bases ficam disponíveis offline. Assistir aos vídeos no YouTube exige conexão.",
                  "The tuner, metronome, chords and backing track list work offline. Watching videos on YouTube requires an internet connection.",
                ),
              ],
              [
                t("Posso usar no violão?", "Can I use a guitar?"),
                t(
                  "Sim. Toque no nome do instrumento no afinador para escolher Violão. Os diagramas de acordes são para cavaquinho.",
                  "Yes. Tap the instrument name in the tuner and select Guitar. Chord diagrams are for cavaquinho.",
                ),
              ],
            ].map(([title, text]) => (
              <Accordion.Item key={title} value={title}>
                <Accordion.Header>
                  <Accordion.Trigger>
                    {title}
                    <ChevronDown aria-hidden />
                  </Accordion.Trigger>
                </Accordion.Header>
                <Accordion.Content>
                  <p>{text}</p>
                </Accordion.Content>
              </Accordion.Item>
            ))}
          </Accordion.Root>
        </section>
        <section id="story">
          <img
            src="/founder.webp"
            alt={t(
              "Daniel Pisati tocando cavaquinho",
              "Daniel Pisati playing cavaquinho",
            )}
            loading="lazy"
          />
          <div>
            <div className="kicker">Daniel Pisati</div>
            <h2>{t("Sobre mim", "About me")}</h2>
            <p>
              {t(
                "Sou Daniel Pisati e estou aprendendo a tocar cavaquinho. Usava um app para afinar e outro para marcar o BPM. Abria o YouTube para tocar junto com as levadas de samba e, quando esquecia um acorde, demorava para achar a posição.",
                "I’m Daniel Pisati, and I’m learning to play the cavaquinho. I used one app to tune and another to set the BPM. I’d open YouTube to play along with samba rhythms, then lose my place trying to find a chord shape.",
              )}
            </p>
            <p>
              {t(
                "Criei o PocketJam para reunir tudo isso e aproveitar melhor o tempo que tenho para praticar.",
                "I built PocketJam to bring all of that together and spend more of my practice time playing.",
              )}
            </p>
            <div className="author-links">
              <a className="launch" href="/app">
                {open}
                <ArrowRight />
              </a>
              <a
                href="https://www.pisati.dev/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t(
                  "Portfólio de Daniel Pisati (nova aba)",
                  "Daniel Pisati’s portfolio (new tab)",
                )}
              >
                {t("Portfólio", "Portfolio")}
                <ArrowUpRight aria-hidden />
              </a>
              <a
                href="https://github.com/dpisati"
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t(
                  "GitHub de Daniel Pisati (nova aba)",
                  "Daniel Pisati’s GitHub (new tab)",
                )}
              >
                GitHub
                <ArrowUpRight aria-hidden />
              </a>
            </div>
          </div>
        </section>
        <div className="credits">
          <span>
            <WifiOff />
            {t("Funciona offline", "Works offline")}
          </span>
          <span>
            <ShieldCheck />
            {t("Áudio processado no aparelho", "On-device audio")}
          </span>
        </div>
      </div>
    </div>
  );
}
