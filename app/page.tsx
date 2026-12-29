"use client";
import { useState, useEffect } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  Guitar,
  Timer,
  BookOpen,
  ListMusic,
  Drum,
  Smartphone,
  WifiOff,
  ShieldCheck,
} from "lucide-react";
import "./landing.css";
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
    "Veja onde colocar cada dedo em 240 acordes de cavaquinho. Pratique as trocas com os quadradinhos de samba.",
    "Find finger positions for 240 cavaquinho chords. Practice changes with four-chord samba progressions.",
  ],
  [
    ListMusic,
    "Repertório",
    "Songbook",
    "Guarde suas próprias cifras no aparelho, marque favoritas e simplifique acordes sem perder a versão original.",
    "Keep your own chord sheets on your device, mark favorites and simplify chords while preserving the original.",
  ],
  [
    Drum,
    "Bases",
    "Backing",
    "Explore dez referências no YouTube ou monte uma roda de samba offline com sete instrumentos e BPM ajustável na aba Roda (Beta).",
    "Explore ten YouTube references or build an offline samba circle with seven percussion parts and adjustable tempo in Samba (Beta).",
  ],
] as const;
type Install = Event & { prompt: () => Promise<void> };
export default function Landing() {
  const [en, set] = useState(false),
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
      set(localStorage.getItem("pocketjam.language") === "en");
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
        set(localStorage.getItem("pocketjam.language") === "en");
      } catch {}
    }
    window.addEventListener("pageshow", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("pageshow", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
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
            {t("Quem fez", "About")}
          </a>
          <div
            className="lang-pair"
            role="group"
            aria-label={t("Idioma", "Language")}
          >
            {["PT", "EN"].map((v, i) => (
              <button
                key={v}
                lang={i ? "en" : "pt-BR"}
                aria-label={i ? "English" : "Português (Brasil)"}
                aria-pressed={en === !!i}
                onClick={() => {
                  set(!!i);
                  try {
                    localStorage.setItem("pocketjam.language", i ? "en" : "pt");
                  } catch {}
                }}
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
            ))}
          </div>
          <a href="/app">
            {open}
            <ArrowUpRight />
          </a>
        </div>
        <div className="showcase">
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
                "Afine seu instrumento, consulte acordes e pratique com uma roda de samba no bolso.",
                "Tune your instrument, look up chords and practice with a samba circle in your pocket.",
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
            <svg
              className="soundscape"
              aria-hidden="true"
              viewBox="0 0 600 420"
            >
              {Array.from({ length: 26 }, (_, i) => (
                <path
                  key={i}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth=".9"
                  d={`M-20 ${180 + i * 3} C110 ${-160 + i * 25} 148 ${600 - i * 11} 300 205 S490 ${-80 + i * 25} 620 ${210 - i * 4}`}
                />
              ))}
            </svg>
            <img
              className="device"
              width="390"
              height="844"
              src={"/" + (en ? "en" : "pt") + tab + ".webp"}
              alt={tools[tab][en ? 2 : 1]}
            />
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
                "Do primeiro acorde à roda.",
                "From first chord to samba circle.",
              )}
            </h2>
            <p>
              {t(
                "Todos os níveis têm acesso ao catálogo completo. As etiquetas de dificuldade ajudam a escolher por onde começar.",
                "Every level has access to the full catalog. Difficulty labels help you decide where to start.",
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
                  "Abra Acordes, escolha Quadradinhos e comece pelo de Sol. Passe pelas quatro posições devagar.",
                  "In Chords, select four-chord progressions and start in G. Move slowly through the four shapes.",
                ),
              ],
              [
                t("Entre no ritmo", "Find your groove"),
                t(
                  "Em Bases, abra Roda (Beta) e comece só com o pandeiro a 70 BPM. Adicione o surdo quando as trocas ficarem confortáveis.",
                  "In Backing, select Samba (Beta) and start with just the pandeiro at 70 BPM. Bring in the surdo once the changes feel comfortable.",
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
            <div className="kicker">
              <Smartphone />
              PocketJam
            </div>
            <h2>{t("Como instalar", "How to install")}</h2>
            <p>
              {t(
                "Abra uma vez com internet. Depois, até a roda de samba funciona offline. Os vídeos do YouTube precisam de conexão.",
                "Open once online. Even the samba circle works offline after that. YouTube videos require internet.",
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
          <div className="guide">
            <b>iPhone · Safari</b>
            <p>
              {t(
                "Toque em Compartilhar e escolha Adicionar à Tela de Início. Confirme em Adicionar.",
                "Tap Share and select Add to Home Screen. Tap Add to confirm.",
              )}
            </p>
            <b>Android · Chrome</b>
            <p>
              {t(
                "Abra o menu ⋮ e toque em Adicionar à tela inicial ou Instalar aplicativo. Confirme a instalação.",
                "Open the ⋮ menu and tap Add to Home screen or Install app. Confirm installation.",
              )}
            </p>
          </div>
        </section>

        <section id="faq">
          <div>
            <div className="kicker">FAQ</div>
            <h2>{t("Dúvidas frequentes", "Frequently asked questions")}</h2>
          </div>
          <div>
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
                  "Não. Favoritos, ajustes e cifras ficam neste navegador. Limpar os dados do site apaga essas informações.",
                  "No. Favorites, settings and chord sheets stay in this browser. Clearing site data removes them.",
                ),
              ],
              [
                t("O que funciona offline?", "What works offline?"),
                t(
                  "Após o primeiro carregamento, as cinco ferramentas funcionam sem rede. Links e vídeos do YouTube precisam de internet.",
                  "After the first load, all five tools work offline. YouTube links and videos require internet.",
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
              <details key={title}>
                <summary>{title}</summary>
                <p>{text}</p>
              </details>
            ))}
          </div>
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
            <h2>{t("Por que criei o PocketJam", "Why I built PocketJam")}</h2>
            <p>
              {t(
                "Quando pego o cavaquinho, quero afinar, ligar o metrônomo e tirar uma dúvida de acorde sem perder o ritmo. Criei o PocketJam para ter tudo isso à mão. E quando falta companhia para ensaiar, é só chamar a roda.",
                "When I pick up my cavaquinho, I want to tune up, start a metronome and check a chord without missing a beat. I built PocketJam to keep all three within reach. And when I’m practicing solo, I can always bring in the samba circle.",
              )}
            </p>
            <a className="launch" href="/app">
              {open}
              <ArrowRight />
            </a>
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
