import { useEffect, useState } from "react";
import { ExternalLink, Trash2 } from "lucide-react";
const refs = [
  [
    "SD99Ej7-rL4",
    60,
    "Guitare Improvisation",
    "Samba Playback (60 bpm) : Surdo + Pandeiro + Tamborim (clave 2)",
  ],
  [
    "nc0Ui6xHPC4",
    70,
    "Guitare Improvisation",
    "Samba Playback (70 bpm) : Surdo + Pandeiro + Tamborim (clave 2)",
  ],
  [
    "xQOCfau91xM",
    80,
    "Guitare Improvisation",
    "Samba Playback (80 bpm) : Surdo + Pandeiro + Tamborim (clave 2)",
  ],
  [
    "_WjpYxwz2fI",
    90,
    "Guitare Improvisation",
    "Samba Playback (90 bpm) : Surdo + Pandeiro + Tamborim (clave 1)",
  ],
  [
    "Aa3qtJE2wIo",
    100,
    "Guitare Improvisation",
    "Samba Playback (100 bpm) : Surdo + Pandeiro + Tamborim (clave 1)",
  ],
  [
    "d0idv9u2nNc",
    110,
    "Guitare Improvisation",
    "Samba Playback (110 bpm) : Surdo + Pandeiro + Tamborim (clave 3)",
  ],
  [
    "O15P0lAYKWY",
    78,
    "Alceu Maia",
    "Batucada base só tantan e pandeiro em 78 bpm (samba lento), pra tocar com cavaco, banjo, violão etc.",
  ],
  [
    "fbqJ00sDX3s",
    90,
    "Canal do Naldo",
    "BATUCADA LOOP ACOMPANHAMENTO SAMBA (90 BPM ) PERCUSSÃO",
  ],
  [
    "YSM2twcyUsE",
    100,
    "andycavaco",
    "(BATUCADA) Base de SAMBA 100 BPM - DOWNLOAD free",
  ],
  [
    "8ayz-7Z64-w",
    100,
    "Léo do Cavaco",
    "BATUCADA PARA ACOMPANHAMENTO - Pagode e Samba | 100 BPM(Cavaco, Banjo e Violão)",
  ],
] as const;
const valid = /^[a-zA-Z0-9_-]{11}$/;
const key = "pocketjam.youtube.v1";
const link = (id: string) => "https://www.youtube.com/watch?v=" + id;
function parse(raw: string) {
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== "https:") return;
    const host = url.hostname.replace(/^(www|m)\./, "");
    const id =
      host === "youtu.be"
        ? url.pathname.slice(1)
        : host === "youtube.com" || host === "youtube-nocookie.com"
          ? url.pathname === "/watch"
            ? url.searchParams.get("v")
            : url.pathname.match(/^\/(embed|shorts|live)\/([^/]+)$/)?.[2]
          : null;
    if (id && valid.test(id) && !refs.some((r) => r[0] === id)) return id;
  } catch {
    return;
  }
}
type Item = { id: string; name: string };
function warn() {
  window.dispatchEvent(new Event("storage-failed"));
}
export default function Youtube({ en }: { en: boolean }) {
  const [saved, set] = useState<Item[]>([]),
    [active, show] = useState(""),
    [normal, session] = useState(false),
    [bad, error] = useState(false),
    [online, network] = useState(false);
  useEffect(() => {
    try {
      const items = JSON.parse(localStorage.getItem(key) || "[]");
      if (
        !Array.isArray(items) ||
        !items.every(
          (i) => typeof i?.name === "string" && parse(link(i.id)) === i.id,
        )
      )
        throw Error();
      set(items);
    } catch {
      warn();
    }
    function update() {
      network(navigator.onLine);
      if (!navigator.onLine) show("");
    }
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  function save(items: Item[]) {
    try {
      localStorage.setItem(key, JSON.stringify(items));
      set(items);
      return true;
    } catch {
      warn();
      return false;
    }
  }
  return (
    <div className="videos">
      <p>
        {!online
          ? en
            ? "Offline. Connect to watch."
            : "Sem conexão. Conecte-se para assistir."
          : en
            ? "Internet required. References open on YouTube."
            : "É preciso internet. As referências abrem no YouTube."}
      </p>
      <details
        open={saved.length > 0}
        onToggle={(e) => {
          if (!e.currentTarget.open) show("");
        }}
      >
        <summary>
          {en ? "My authorized videos" : "Meus vídeos autorizados"}
        </summary>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget,
              data = new FormData(form),
              id = parse(String(data.get("url")));
            error(!id);
            if (
              id &&
              save([
                { id, name: String(data.get("title")).trim() || id },
                ...saved.filter((v) => v.id !== id),
              ])
            ) {
              form.reset();
              if (online) show(id);
            }
          }}
        >
          <input
            required
            type="url"
            name="url"
            placeholder="https://youtu.be/…"
            aria-label="URL"
          />
          <input
            name="title"
            maxLength={80}
            placeholder={en ? "Title (optional)" : "Título (opcional)"}
            aria-label={en ? "Title" : "Título"}
          />
          <label>
            <input required type="checkbox" />{" "}
            {en
              ? "I own this video or have permission to embed it."
              : "O vídeo é meu ou tenho autorização para incorporá-lo."}
          </label>
          <button>
            {online
              ? en
                ? "Save and open player"
                : "Salvar e abrir player"
              : en
                ? "Save link"
                : "Salvar link"}
          </button>
          {bad && (
            <p role="alert">
              {en
                ? "Use a valid YouTube link outside the reference list."
                : "Use um link válido do YouTube fora das referências."}
            </p>
          )}
        </form>
        {saved.length > 0 && (
          <label className="yt-session">
            <input
              type="checkbox"
              checked={normal}
              onChange={(e) => {
                show("");
                session(e.target.checked);
              }}
            />
            {en
              ? "Use the standard YouTube player with your session if supported by this browser."
              : "Usar o player padrão do YouTube com sua sessão se o navegador permitir."}
          </label>
        )}
        {saved.map(({ id, name }) => (
          <article key={id}>
            <b>{name}</b>
            <div>
              <button
                disabled={!online}
                onClick={() => show(active === id ? "" : id)}
              >
                {active === id
                  ? en
                    ? "Close"
                    : "Fechar"
                  : en
                    ? "Watch here"
                    : "Assistir aqui"}
              </button>
              <a href={link(id)} target="_blank" rel="noopener noreferrer">
                {en ? "Open on YouTube" : "Abrir no YouTube"} ↗
              </a>
              <button
                aria-label={(en ? "Remove " : "Excluir ") + name}
                onClick={() => {
                  if (save(saved.filter((i) => i.id !== id)) && active === id)
                    show("");
                }}
              >
                <Trash2 size={17} />
              </button>
            </div>
            {active === id && (
              <>
                <iframe
                  title={name}
                  src={
                    (normal
                      ? "https://www.youtube.com"
                      : "https://www.youtube-nocookie.com") +
                    "/embed/" +
                    id +
                    "?autoplay=0&playsinline=1"
                  }
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                />
                <p>
                  {en
                    ? "Blocked or asked to sign in? Open on YouTube above."
                    : "Se o vídeo estiver bloqueado ou pedir login, use Abrir no YouTube acima."}
                </p>
              </>
            )}
          </article>
        ))}
      </details>
      {refs.map(([id, bpm, artist, title]) => (
        <a key={id} target="_blank" rel="noopener noreferrer" href={link(id)}>
          <b>
            {bpm} BPM · {artist}
            <ExternalLink size={16} />
          </b>
          {title}
        </a>
      ))}
    </div>
  );
}
