import { Choice } from "./choice";
import { useState, useEffect, useMemo } from "react";
import {
  Star,
  ArrowLeft,
  FileMusic,
  Plus,
  Check,
  Search,
  Pencil,
} from "lucide-react";
import { artists, parseChart, simplify } from "@/lib/songs.mjs";
import "./songs.css";
const catalog = artists.flatMap(([artist, url, ...titles]) =>
  titles.map((title) => ({ artist, title, url, id: artist + "/" + title })),
);
const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f’']/g, "")
    .toLowerCase();
const storage = "pocketjam.songs.v1";
type Entry = {
  artist: string;
  title: string;
  id: string;
  url: string;
  chart: string;
};
const empty = { artist: "", title: "", id: "", url: "", chart: "" };
export default function Songs({ en, skill }: { en: boolean; skill: number }) {
  const [stars, setStars] = useState<string[]>([]);
  const [draft, resume] = useState<Entry | null>(null);
  const starKey = "pocketjam.songStars",
    draftKey = "pocketjam.chartDraft";
  function favorite(c: Entry) {
    const active = stars.includes(c.id);
    return (
      <button
        type="button"
        className="favorite"
        aria-label={
          (en
            ? active
              ? "Unfavorite "
              : "Favorite "
            : active
              ? "Desfavoritar "
              : "Favoritar ") +
          c.title +
          " · " +
          c.artist
        }
        aria-pressed={active}
        onClick={() => {
          const next = active
            ? stars.filter((id) => id !== c.id)
            : [...stars, c.id];
          try {
            localStorage.setItem(starKey, JSON.stringify(next));
            setStars(next);
          } catch {
            fail(true);
          }
        }}
      >
        <Star size={21} fill={active ? "currentColor" : "none"} />
      </button>
    );
  }
  const [saved, update] = useState<Entry[]>([]),
    [filter, by] = useState(""),
    [q, search] = useState("");
  const [selected, select] = useState<Entry | null>(null),
    [editing, edit] = useState(false),
    [simple, reduce] = useState(false),
    [error, fail] = useState(false);
  const chart = useMemo(
    () => parseChart(selected?.chart ?? ""),
    [selected?.chart],
  );
  useEffect(() => {
    try {
      update(JSON.parse(localStorage.getItem(storage) || "[]"));
      setStars(JSON.parse(localStorage.getItem(starKey) || "[]"));
      resume(JSON.parse(localStorage.getItem(draftKey) || "null"));
    } catch {
      fail(true);
    }
  }, []);
  function modify(entry: Entry) {
    select(entry);
    resume(entry);
    try {
      localStorage.setItem(draftKey, JSON.stringify(entry));
    } catch {
      fail(true);
    }
  }
  function clearDraft() {
    try {
      localStorage.removeItem(draftKey);
      resume(null);
    } catch {
      fail(true);
    }
  }
  function save(next: Entry[]) {
    try {
      localStorage.setItem(storage, JSON.stringify(next));
      update(next);
      fail(false);
      clearDraft();
      return true;
    } catch {
      fail(true);
      return false;
    }
  }
  const list = [
    ...saved,
    ...catalog
      .filter((c) => !saved.some((v) => v.id === c.id))
      .map((c) => ({ ...c, chart: "" })),
  ].filter(
    (c) =>
      (!filter ||
        (filter === "favorites"
          ? stars.includes(c.id)
          : filter === "saved"
            ? c.chart
            : c.artist === filter)) &&
      normalize(c.title + " " + c.artist).includes(normalize(q)),
  );
  function open(c: Entry) {
    if (draft && draft.id !== c.id) {
      if (
        !confirm(
          en ? "Discard the previous draft?" : "Descartar o rascunho anterior?",
        )
      )
        return;
      clearDraft();
    }
    if (draft?.id === c.id) {
      select(draft);
      edit(true);
      return;
    }
    select(c);
    try {
      reduce(
        localStorage.getItem("pocketjam.chartMode")
          ? localStorage.getItem("pocketjam.chartMode") === "simple"
          : skill === 0,
      );
    } catch {
      reduce(skill === 0);
    }
    edit(!c.chart);
  }
  function display(value: boolean) {
    reduce(value);
    try {
      localStorage.setItem(
        "pocketjam.chartMode",
        value ? "simple" : "original",
      );
    } catch {
      fail(true);
    }
  }
  function back() {
    select(null);
    edit(false);
  }
  return (
    <section className="songs">
      {error && (
        <p role="alert">
          {en
            ? "Could not access local storage. Copy your text before leaving."
            : "Armazenamento indisponível. Copie seu texto antes de sair."}
        </p>
      )}
      {!selected ? (
        <>
          <div className="songbar">
            <h2>{en ? "Songbook" : "Repertório"}</h2>
            <button onClick={() => open({ ...empty, id: crypto.randomUUID() })}>
              <Plus size={18} />
              {en ? "Add" : "Adicionar"}
            </button>
          </div>
          <div className="songsearch">
            <Search size={16} />
            <input
              placeholder={en ? "Title or artist" : "Título ou artista"}
              aria-label={en ? "Search songs" : "Buscar músicas"}
              value={q}
              onChange={(e) => search(e.target.value)}
            />
            <Choice
              label={en ? "Filter" : "Filtrar"}
              value={filter}
              onChange={by}
              options={[
                ["", en ? "All" : "Todos"],
                ["favorites", en ? "Favorites" : "Favoritas"],
                ["saved", en ? "Saved" : "Salvas"],
                ...artists.map(([n]): [string, string] => [n, n]),
              ]}
            />
          </div>
          <div className="songlist">
            {draft && (
              <div className="songrow">
                <button
                  onClick={() => {
                    select(draft);
                    edit(true);
                  }}
                >
                  {en ? "Resume draft" : "Retomar rascunho"} · {draft.title}
                </button>
                <button
                  className="favorite"
                  aria-label={en ? "Discard draft" : "Descartar rascunho"}
                  onClick={() => {
                    if (confirm(en ? "Discard draft?" : "Descartar rascunho?"))
                      clearDraft();
                  }}
                >
                  ×
                </button>
              </div>
            )}
            {!list.length && <p>{en ? "No matches" : "Sem resultados"}</p>}
            {list.map((c) => (
              <div className="songrow" key={c.id}>
                <button onClick={() => open(c)}>
                  <FileMusic size={21} />
                  <span>
                    {c.title}
                    <small>{c.artist}</small>
                  </span>
                  {c.chart ? (
                    <Check size={19} aria-label={en ? "Saved" : "Salva"} />
                  ) : (
                    <Plus size={18} />
                  )}
                </button>
                {favorite(c)}
              </div>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="songbar">
            <button aria-label={en ? "Back" : "Voltar"} onClick={back}>
              <ArrowLeft size={22} />
            </button>
            <div>
              <b>{selected.title || (en ? "New song" : "Nova música")}</b>
              <small>{selected.artist}</small>
            </div>
            {!editing && (
              <button
                aria-label={en ? "Edit" : "Editar"}
                onClick={() => edit(true)}
              >
                <Pencil size={19} />
              </button>
            )}
          </div>
          {editing ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!selected.title.trim() || !selected.chart.trim()) return;
                if (
                  save([selected, ...saved.filter((c) => c.id !== selected.id)])
                )
                  edit(false);
              }}
            >
              {!selected.url && (
                <div className="songfields">
                  <input
                    required
                    aria-label={en ? "Title" : "Título"}
                    placeholder={en ? "Title" : "Título"}
                    value={selected.title}
                    onChange={(e) =>
                      modify({ ...selected, title: e.target.value })
                    }
                  />
                  <input
                    aria-label={en ? "Artist" : "Artista"}
                    placeholder={en ? "Artist" : "Artista"}
                    value={selected.artist}
                    onChange={(e) =>
                      modify({ ...selected, artist: e.target.value })
                    }
                  />
                </div>
              )}
              <small>
                {en
                  ? "Paste your own chart. Use [C] before a word or place chords on the line above. Saved only in this browser."
                  : "Cole sua cifra. Use [C] antes da palavra ou ponha os acordes na linha de cima. Fica só neste navegador."}
              </small>
              <textarea
                aria-label={en ? "Chart" : "Cifra"}
                spellCheck={false}
                required
                value={selected.chart}
                onChange={(e) => modify({ ...selected, chart: e.target.value })}
              />
              <div className="songbar">
                {saved.some((c) => c.id === selected.id) && (
                  <button
                    type="button"
                    onClick={() => {
                      if (
                        confirm(
                          en ? "Delete saved chart?" : "Apagar cifra salva?",
                        ) &&
                        save(saved.filter((c) => c.id !== selected.id))
                      )
                        back();
                    }}
                  >
                    {en ? "Delete" : "Excluir"}
                  </button>
                )}
                <button
                  disabled={!selected.title.trim() || !selected.chart.trim()}
                >
                  {en ? "Save" : "Salvar"}
                </button>
              </div>
            </form>
          ) : (
            <>
              <div className="picker">
                <button aria-pressed={!simple} onClick={() => display(false)}>
                  Original
                </button>
                <button aria-pressed={simple} onClick={() => display(true)}>
                  {en ? "Simplified" : "Simplificada"}
                </button>
              </div>
              <div className="chart">
                <small>
                  {skill === 0
                    ? en
                      ? "Change chords above the marked words."
                      : "Troque de acorde sobre a palavra marcada."
                    : skill === 1
                      ? en
                        ? "Switch views to compare chord shapes."
                        : "Alterne as versões para comparar as cifras."
                      : new Set(
                          chart
                            .flat()
                            .filter((c) => c.symbol)
                            .map((c) =>
                              simple ? simplify(c.symbol) : c.symbol,
                            ),
                        ).size +
                        (en ? " distinct chords" : " acordes distintos") +
                        (skill === 3
                          ? " · " +
                            chart
                              .flat()
                              .filter(
                                (c) =>
                                  c.symbol && simplify(c.symbol) !== c.symbol,
                              ).length +
                            (en ? " simplifications" : " simplificações")
                          : "")}
                </small>
                {chart.map((row, i) => (
                  <div key={i}>
                    {row.map(({ symbol, text }, j) => (
                      <span key={j}>
                        <b>{simple ? simplify(symbol) : symbol}</b>
                        {text}
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
