import { preferences } from "./preferences";
import { useSwipe } from "./use-swipe";
import { Choice } from "./choice";
import { Diagram } from "./library";
import { songChord } from "@/lib/song-chord.mjs";
import positions from "@/lib/positions.json";
import pageSizes from "@/lib/page-sizes.json";
import { Play, Pause, X } from "lucide-react";
import { useRef, useState, useEffect, useMemo } from "react";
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
import sheets from "@/lib/apostilas.json";
import "./songs.css";
const suggestions = artists.flatMap(([artist, url, ...titles]) =>
  titles.map((title) => ({ artist, title, url, id: artist + "/" + title })),
);
const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f’']/g, "")
    .toLowerCase();
// Percent coordinates are relative to each printed page, including at zoom.
const hits = positions as unknown as Record<string, [string, number, number][]>;
const storage = "pocketjam.songs.v1";
type Entry = {
  artist: string;
  title: string;
  id: string;
  url: string;
  chart: string;
  book?: string;
  pages?: string[];
};
const books: Record<string, string[]> = {
  "7": ["40 músicas fáceis", "40 easy songs"],
  "6": ["Roda de samba", "Samba circle"],
  "5": ["Módulo 5", "Module 5"],
  "4": ["Módulo 4 · Trecho", "Module 4 · Excerpt"],
  "3": ["Módulo 3", "Module 3"],
};
const keyOf = (artist: string, title: string) =>
  normalize(artist + "/" + title).replace(/[^a-z0-9]/g, "");
const library: Entry[] = sheets.map((sheet) => {
  const previous = suggestions.find(
    (s) => keyOf(s.artist, s.title) === keyOf(sheet.artist, sheet.title),
  );
  return { ...sheet, id: previous?.id ?? "pdf/" + sheet.pages[0], url: "" };
});
const catalog: Entry[] = [
  ...library,
  ...suggestions
    .filter((s) => !library.some((c) => c.id === s.id))
    .map((s) => ({ ...s, chart: "" })),
];
const source = (c: Entry, en: boolean) => (c.book ? books[c.book]?.[+en] : "");
const empty = { artist: "", title: "", id: "", url: "", chart: "" };
function AutoScroll({
  en,
  reader,
}: {
  en: boolean;
  reader: React.RefObject<HTMLDivElement | null>;
}) {
  const [running, run] = useState(false);
  const [speed, setSpeed] = useState(1);
  useEffect(() => {
    try {
      const value = Number(preferences().getItem("pocketjam.scrollSpeed"));
      if (value >= 0.25 && value <= 3) setSpeed(value);
    } catch {}
  }, []);
  useEffect(() => {
    const el = reader.current;
    if (!running || !el) return;
    let frame = 0,
      last = performance.now(),
      remainder = 0;
    function stop() {
      run(false);
    }
    function tick(now: number) {
      if (!el || document.hidden || document.querySelector("dialog[open]"))
        return stop();
      // Accumulate fractional pixels even when the browser rounds scrollTop.
      remainder += Math.min(now - last, 100) * speed * 0.024;
      last = now;
      if (remainder >= 1) {
        const before = el.scrollTop;
        el.scrollTop += Math.floor(remainder);
        remainder -= el.scrollTop - before;
      }
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 1) return stop();
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    el.addEventListener("pointerdown", stop);
    el.addEventListener("wheel", stop);
    document.addEventListener("visibilitychange", stop);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("pointerdown", stop);
      el.removeEventListener("wheel", stop);
      document.removeEventListener("visibilitychange", stop);
    };
  }, [running, speed, reader]);
  const label = running
    ? en
      ? "Pause scrolling"
      : "Pausar rolagem"
    : en
      ? "Auto-scroll"
      : "Rolagem automática";
  return (
    <div className="song-scroll">
      <button
        type="button"
        aria-label={label}
        onClick={() => {
          const el = reader.current;
          if (
            !running &&
            el &&
            el.scrollTop + el.clientHeight >= el.scrollHeight - 1
          )
            el.scrollTop = 0;
          run(!running);
        }}
      >
        {running ? <Pause size={16} /> : <Play size={16} />}
        {running ? (en ? "Pause" : "Pausar") : en ? "Auto-scroll" : "Rolar"}
      </button>
      <input
        type="range"
        aria-label={en ? "Scroll speed" : "Velocidade da rolagem"}
        min="0.25"
        max="3"
        step="0.25"
        value={speed}
        onChange={(e) => {
          setSpeed(e.target.valueAsNumber);
          try {
            preferences().setItem("pocketjam.scrollSpeed", e.target.value);
          } catch {}
        }}
      />
      <output>{String(speed).replace(".", en ? "." : ",")}×</output>
    </div>
  );
}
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
            preferences().setItem(starKey, JSON.stringify(next));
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
  const [paper, setPaper] = useState(false),
    [zoom, setZoom] = useState(1);
  const [selected, select] = useState<Entry | null>(null),
    [editing, edit] = useState(false),
    [simple, reduce] = useState(false),
    [error, fail] = useState(false);
  // Only collapse the printed headers in unedited workbook entries.
  const { chart, credits, keyName } = useMemo(() => {
    const lines = (selected?.chart ?? "").split("\n");
    const header: string[] = [];
    let keyName = "";
    if (
      selected?.id &&
      selected.book &&
      !saved.some((c) => c.id === selected.id)
    ) {
      const idx = lines.slice(0, 8).findIndex((line) => /^tom:/i.test(line));
      if (idx >= 0) {
        header.push(...lines.splice(0, idx));
        keyName = lines.shift()!.slice(4).trim().replace(/ +/g, " ");
        if (/^vídeo:/i.test(lines[0])) header.push(lines.shift()!);
      } else if (/^quadradinho +de +/i.test(lines[0])) {
        header.push(...lines.splice(0, 2));
      } else if (normalize(lines[0]) === normalize(selected.title)) {
        header.push(lines.shift()!);
      }
    }
    return {
      chart: parseChart(lines.join("\n")),
      credits: header.join("\n"),
      keyName,
    };
  }, [selected, saved]);
  const reader = useRef<HTMLDivElement>(null);
  const popup = useRef<HTMLDialogElement>(null);
  const [symbol, setSymbol] = useState("");
  const shape = songChord(symbol);
  function reveal(name: string) {
    setSymbol(name);
    popup.current?.showModal();
  }
  const visible = (name: string) => (simple ? simplify(name) : name);
  const symbols = Array.from(
    new Set(
      paper && selected?.pages
        ? selected.pages.flatMap((page) => hits[page].map(([name]) => name))
        : chart.flatMap((row) =>
            row
              .filter((cell) => cell.symbol)
              .map((cell) => visible(cell.symbol)),
          ),
    ),
  );
  const swipeChord = useSwipe((direction) => {
    const index = symbols.indexOf(symbol);
    const next = symbols[index + direction];
    if (index >= 0 && next && songChord(next)) {
      setSymbol(next);
      popup.current?.scrollTo(0, 0);
    }
  });
  function chordButton(name: string) {
    const chord = songChord(name);
    if (!chord) return name;
    return (
      <button
        type="button"
        aria-label={name + " · " + (en ? chord.en : chord.pt)}
        aria-haspopup="dialog"
        onClick={() => reveal(name)}
      >
        {name}
      </button>
    );
  }
  const chordStrip = symbols.length > 0 && (
    <section
      className="sheet-chords"
      aria-label={en ? "Chords in this song" : "Acordes da música"}
    >
      <h3>{en ? "Chords" : "Acordes"}</h3>
      {symbols.map((name) => (
        <span key={name}>{chordButton(name)}</span>
      ))}
    </section>
  );
  useEffect(() => {
    try {
      update(JSON.parse(preferences().getItem(storage) || "[]"));
      setStars(JSON.parse(preferences().getItem(starKey) || "[]"));
      resume(JSON.parse(preferences().getItem(draftKey) || "null"));
    } catch {
      fail(true);
    }
  }, []);
  function modify(entry: Entry) {
    select(entry);
    resume(entry);
    try {
      preferences().setItem(draftKey, JSON.stringify(entry));
    } catch {
      fail(true);
    }
  }
  function clearDraft() {
    try {
      preferences().removeItem(draftKey);
      resume(null);
    } catch {
      fail(true);
    }
  }
  function save(next: Entry[]) {
    try {
      preferences().setItem(storage, JSON.stringify(next));
      update(next);
      fail(false);
      clearDraft();
      return true;
    } catch {
      fail(true);
      return false;
    }
  }
  const personal = new Set(saved.map((s) => s.id));
  const entries = [
    ...saved.map((entry) => {
      const printed = library.find((c) => c.id === entry.id);
      return printed ? { ...printed, ...entry } : entry;
    }),
    ...catalog.filter((c) => !personal.has(c.id)),
  ];
  const list = entries.filter((c) => {
    const match =
      !filter ||
      (filter === "favorites"
        ? stars.includes(c.id)
        : filter === "saved"
          ? personal.has(c.id)
          : filter === "pdf"
            ? !!c.book
            : filter === c.book || filter === c.artist);
    return match && normalize(c.title + " " + c.artist).includes(normalize(q));
  });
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
    setZoom(1);
    setPaper(!!c.pages && !personal.has(c.id));
    try {
      reduce(
        preferences().getItem("pocketjam.chartMode")
          ? preferences().getItem("pocketjam.chartMode") === "simple"
          : skill === 0,
      );
    } catch {
      reduce(skill === 0);
    }
    edit(!c.chart && !c.pages);
  }
  function display(value: boolean) {
    reduce(value);
    try {
      preferences().setItem(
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
                ["pdf", en ? "All workbooks" : "Todas as apostilas"],
                ...["7", "6", "5", "4", "3"].map((id): [string, string] => [
                  id,
                  books[id][+en],
                ]),
                ...Array.from(
                  new Set(entries.map((c) => c.artist).filter(Boolean)),
                )
                  .sort((a, b) => a.localeCompare(b, "pt"))
                  .map((n): [string, string] => [n, n]),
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
                    <small>
                      {[c.artist, source(c, en)].filter(Boolean).join(" · ")}
                    </small>
                  </span>
                  {personal.has(c.id) ? (
                    <Check size={19} aria-label={en ? "Saved" : "Salva"} />
                  ) : c.pages ? (
                    <span className="pdf-tag">PDF</span>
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
              <small>
                {[selected.artist, source(selected, en)]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
            </div>
            {!editing && selected.chart && !paper && (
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
          ) : paper && selected.pages ? (
            <>
              <div className="picker">
                {selected.chart && (
                  <button onClick={() => setPaper(false)}>
                    {en ? "Text" : "Texto"}
                  </button>
                )}
                <button
                  disabled={zoom === 1}
                  aria-label={en ? "Zoom out" : "Reduzir"}
                  onClick={() => setZoom(zoom - 0.25)}
                >
                  −
                </button>
                <small>{Math.round(zoom * 100)}%</small>
                <button
                  disabled={zoom === 3}
                  aria-label={en ? "Zoom in" : "Ampliar"}
                  onClick={() => setZoom(zoom + 0.25)}
                >
                  +
                </button>
              </div>
              <div
                ref={reader}
                className="chart sheet-reader"
                key={"pages" + selected.id}
              >
                {chordStrip}
                {selected.pages.map((page) => (
                  <section
                    className="score-page"
                    key={page}
                    style={{
                      width: zoom * 100 + "%",
                      aspectRatio: pageSizes[page as keyof typeof pageSizes],
                    }}
                  >
                    <img
                      src={"/cifras/" + page + ".webp"}
                      alt={
                        selected.title +
                        " · " +
                        source(selected, en) +
                        " · p. " +
                        page.split("-")[1]
                      }
                    />
                    {hits[page].map(([name, x, y], i) => (
                      <button
                        key={i}
                        type="button"
                        aria-label={name}
                        aria-haspopup="dialog"
                        onClick={() => reveal(name)}
                        style={{
                          left: x + "%",
                          top: y + "%",
                          width: Math.max(3.2, name.length * 1.65) + "%",
                        }}
                      />
                    ))}
                  </section>
                ))}
              </div>
              <AutoScroll en={en} reader={reader} key="pdf" />
            </>
          ) : (
            <>
              <div className="picker">
                {selected.pages && (
                  <button onClick={() => setPaper(true)}>PDF</button>
                )}
                <button aria-pressed={!simple} onClick={() => display(false)}>
                  Original
                </button>
                <button aria-pressed={simple} onClick={() => display(true)}>
                  {en ? "Simplified" : "Simplificada"}
                </button>
              </div>
              <div ref={reader} className="chart">
                {chordStrip}
                {credits && (
                  <details className="sheet-credits">
                    <summary>
                      {keyName &&
                        (en ? "Key" : "Tom") + " · " + keyName + " · "}
                      {en ? "Credits" : "Créditos"}
                    </summary>
                    {credits}
                  </details>
                )}
                {chart.map((row, i) => (
                  <div key={i}>
                    {row.map(({ symbol, text }, j) => (
                      <span key={j}>
                        <b>{symbol ? chordButton(visible(symbol)) : null}</b>
                        {text}
                      </span>
                    ))}
                  </div>
                ))}
              </div>
              <AutoScroll en={en} reader={reader} key="text" />
            </>
          )}
        </>
      )}
      <dialog
        className="song-chord"
        {...swipeChord}
        ref={popup}
        aria-labelledby="song-shape-title"
        onClick={(event) => {
          if (event.target !== event.currentTarget) return;
          const r = event.currentTarget.getBoundingClientRect();
          if (
            event.clientX < r.left ||
            event.clientX > r.right ||
            event.clientY < r.top ||
            event.clientY > r.bottom
          )
            event.currentTarget.close();
        }}
      >
        <header>
          <h2 id="song-shape-title">
            {symbol} · {en ? shape?.en : shape?.pt}
          </h2>
          <button
            aria-label={en ? "Close" : "Fechar"}
            onClick={() => popup.current?.close()}
          >
            <X size={20} />
          </button>
        </header>
        {shape && <Diagram c={shape} en={en} />}
        <small>
          {en
            ? "Strings 4 to 1, left to right"
            : "Da esquerda para a direita, cordas 4 a 1"}
        </small>
      </dialog>
    </section>
  );
}
