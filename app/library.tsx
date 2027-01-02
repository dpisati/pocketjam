import { preferences } from "./preferences";
import { Choice } from "./choice";
import { useEffect, useLayoutEffect, useState, useRef } from "react";
import { Search, X, ChevronLeft, ChevronRight } from "lucide-react";
import {
  chords,
  roots,
  aliases,
  sequences,
  families,
  solfege,
} from "@/lib/chords.mjs";
import "./library.css";
import { levels, grade, first, starters } from "@/lib/levels.mjs";
import { course, courseShapes, order } from "@/lib/course.mjs";
import { caged } from "@/lib/caged.mjs";
type Chord = (typeof chords)[number] & {
  fingers?: number[];
  barre?: boolean;
  missing?: number[];
};
function fingering(c: Chord) {
  // Explicit hands take precedence. For generated shapes suggest a barre
  // only across a run of three or four strings at the lowest pressed fret.
  const low = Math.min(...c.frets);
  const run = c.frets
    .map((v) => (v === low ? "1" : "0"))
    .join("")
    .includes("111");
  const suggested =
    low > 0 && run
      ? c.frets.map((v) => (v === low ? 1 : Math.min(4, v - low + 1)))
      : undefined;
  const fingers =
    c.fingers ??
    suggested ??
    c.frets.map((f, i) =>
      f
        ? 1 +
          c.frets.filter((v, j) => v && (v < f || (v === f && j < i))).length
        : 0,
    );

  const bars = fingers.flatMap((finger, i) => {
    const end = fingers.lastIndexOf(finger),
      fret = c.frets[i];
    return finger > 0 &&
      fret > 0 &&
      i === fingers.indexOf(finger) &&
      end > i &&
      c.frets[end] === fret &&
      c.frets.slice(i, end + 1).every((v) => v >= fret)
      ? [{ start: i, end, fret, finger }]
      : [];
  });
  return { fingers, bars };
}
export function Diagram({ c, en }: { c: Chord; en: boolean }) {
  const high = Math.max(...c.frets);
  const rows = Math.max(4, high - Math.min(...c.frets.filter(Boolean)) + 1);
  const base = Math.max(1, high - rows + 1);
  const lines = Array.from({ length: rows + 1 }, (_, i) => i);
  const { fingers, bars } = fingering(c);
  return (
    <svg
      viewBox={`0 0 136 ${52 + rows * 23}`}
      role="img"
      aria-label={
        (en ? "Frets, low to high: " : "Casas da quarta à primeira: ") +
        c.frets.join(", ") +
        (en ? ". Fingers " : ". Dedos ") +
        fingers.join(", ")
      }
    >
      {lines.map((i) => (
        <path
          key={i}
          stroke={i === 0 && base === 1 ? "#e7e4dc" : "#697984"}
          strokeWidth={i === 0 && base === 1 ? 4 : 1}
          d={`M31 ${25 + i * 23}h78`}
        />
      ))}
      {lines.slice(0, -1).map((i) => (
        <text
          key={i}
          x="14"
          y={40 + i * 23}
          fill="#b6c0c8"
          fontSize="13"
          textAnchor="middle"
        >
          {base + i}
        </text>
      ))}
      {c.frets.map((f, i) => {
        const x = 31 + i * 26;
        return (
          <g key={i}>
            <path
              d={`M${x} 25v${rows * 23}`}
              stroke="#a1acb5"
              strokeWidth={1.9 - i * 0.3}
            />
            {!bars.some((b) => b.fret === f && i >= b.start && i <= b.end) && (
              <>
                {" "}
                <circle
                  cx={x}
                  cy={f ? 36.5 + (f - base) * 23 : 12}
                  r={f ? 9.5 : 5}
                  fill={f ? "#59edbd" : "none"}
                  stroke="#59edbd"
                  strokeWidth={2}
                />
                {f > 0 && (
                  <text
                    x={x}
                    y={42 + (f - base) * 23}
                    textAnchor="middle"
                    fontSize="15"
                    fontWeight="850"
                    fill="#072b23"
                  >
                    {fingers[i]}
                  </text>
                )}
              </>
            )}
            <text
              x={x}
              y={44 + rows * 23}
              fontSize="13"
              fill="#c6d0d7"
              textAnchor="middle"
            >
              {["D4", "G4", "B4", "D5"][i]}
            </text>
          </g>
        );
      })}
      {bars.map(({ start, end, fret }) => (
        <path
          key={start}
          className="barre"
          stroke="#59edbd"
          strokeWidth="15"
          strokeLinecap="round"
          d={`M${31 + start * 26} ${36.5 + (fret - base) * 23}H${31 + end * 26}`}
        />
      ))}{" "}
    </svg>
  );
}
const clean = (q: string) =>
  q
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replaceAll("♯", "#")
    .replaceAll("♭", "b")
    .trim();
export default function Library({ en }: { en: boolean }) {
  const [picked, pick] = useState<Record<string, string>>({});
  const tips = useRef<HTMLDialogElement>(null);
  function storeChoice(name: string, value: string) {
    try {
      preferences().setItem("pocketjam." + name, value);
    } catch {
      window.dispatchEvent(new Event("storage-failed"));
    }
  }
  const [collection, collectionSet] = useState("course");
  useEffect(() => {
    try {
      const saved = preferences().getItem("pocketjam.collection");
      if (saved && ["all", "easy", "caged", "course"].includes(saved))
        collectionSet(saved);
      pick(JSON.parse(preferences().getItem("pocketjam.sequence") || "{}"));
      const tone = Number(preferences().getItem("pocketjam.key") ?? -1);
      if (tone >= 0 && tone < 12) loopKey(tone);
      const chordKey = Number(
        preferences().getItem("pocketjam.chordKey") ?? -1,
      );
      if (chordKey >= 0 && chordKey < 12) key(chordKey);
      preferences().removeItem("pocketjam.showAll");
      mode(preferences().getItem("pocketjam.loops") === "true");
    } catch {
      window.dispatchEvent(new Event("storage-failed"));
    }
  }, []);
  const training = collection === "course";
  const method = collection === "caged";

  const [loops, mode] = useState(false),
    [root, key] = useState(-1),
    [loopRoot, loopKey] = useState(0),
    [quality, filter] = useState("*"),
    [query, search] = useState(""),
    [selected, show] = useState<Chord>(chords[0]);
  const dialog = useRef<HTMLDialogElement>(null),
    scroll = useRef<HTMLDivElement>(null);
  const q = clean(
    query
      .replace(/7(M|\+)$/, "maj7")
      .replace(/7\/9$/, "9")
      .replace(/7\/13$/, "13")
      .replace(/m5-\/7$/, "m7b5")
      .replace(/5\+$/, "aug"),
  );
  const items = chords.filter(
    (c) =>
      (root < 0 || root === c.root) &&
      (quality === "*" || quality === c.suffix) &&
      [c.symbol, c.pt, c.en, aliases[c.root] + c.suffix].some((s) =>
        clean(s).includes(q),
      ),
  );

  const available = (
    training
      ? []
      : method
        ? caged
        : collection === "easy"
          ? starters
          : sequences(loopRoot)
  ).map((row) => ({
    ...row,
    grade:
      collection === "easy"
        ? 0
        : method
          ? row.score <= 16
            ? 1
            : row.score <= 21
              ? 2
              : 3
          : Math.max(...row.items.map(grade)),
  }));
  const rows = training
    ? course
    : available.sort((a, b) => a.grade - b.grade || a.score - b.score);
  const row = rows.find((v) => v.pt === picked[collection]) ?? rows[0];
  const index = rows.findIndex((r) => r.pt === row.pt);
  function choose(v: string) {
    const next = { ...picked, [collection]: v };
    pick(next);
    storeChoice("sequence", JSON.stringify(next));
  }
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const slide = useRef(0);
  function finishSwipe(event: React.TouchEvent<HTMLDivElement>) {
    const start = swipe.current;
    swipe.current = null;
    if (!start || event.touches.length || !event.changedTouches.length) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - start.x;
    const dy = end.clientY - start.y;
    if (Math.abs(dx) < 44 || Math.abs(dx) < 1.5 * Math.abs(dy)) return;
    const direction = Math.sign(dx);
    const next = rows[index + direction];
    if (!next) return;
    slide.current = direction;
    choose(next.pt);
  }
  // Move only the visible results viewport, never each diagram or the search field.
  const sequence = loops ? row?.pt : null;
  useLayoutEffect(() => {
    const direction = slide.current;
    slide.current = 0;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches || !scroll.current?.animate) return;
    const reveal = scroll.current.animate(
      [
        {
          opacity: 0.84,
          translate: direction
            ? -direction * 36 + "px 0"
            : "0 var(--rise, 4px)",
        },
        { opacity: 1, translate: "0 0" },
      ],
      { duration: 165, easing: "cubic-bezier(.21,.82,.27,1)" },
    );
    const cancel = () => reveal.cancel();
    motion.addEventListener("change", cancel);
    return () => {
      motion.removeEventListener("change", cancel);
      cancel();
    };
  }, [loops, collection, root, quality, sequence]);
  function sequenceTitle(r: typeof row) {
    if (training) {
      const [key, exercise] = (en ? r.en : r.pt).split(" · ");
      const tonic = chords.find((c) => c.symbol === key)!;
      const name = en ? tonic.en : tonic.pt;
      const detail = ["Major", "Minor", "Maior", "Menor"].includes(exercise)
        ? ""
        : " · " + exercise;
      return r.score + 1 + " · " + key + " · " + name + detail;
    }
    const c = r.items[0];
    const full = en ? c.en : c.pt;
    if (
      method ||
      (collection === "easy" && r.pt.startsWith("Quadradinho de "))
    ) {
      return en
        ? c.symbol + " · " + full + " turnaround"
        : "Quadradinho de " +
            c.symbol +
            " (" +
            full.replace(/ maior$/, "") +
            ")";
    }
    return c.symbol + " · " + full + " — " + (en ? r.en : r.pt);
  }
  const tip =
    row && "tip" in row ? String(en && "hint" in row ? row.hint : row.tip) : "";
  const featured = items
    .filter((c) => first.includes(c.symbol))
    .sort((a, b) => first.indexOf(a.symbol) - first.indexOf(b.symbol));
  const rank = (s: string) => (order.includes(s) ? order.indexOf(s) : Infinity);
  const others = items
    .filter((c) => !first.includes(c.symbol))
    .sort(
      (a, b) =>
        rank(a.symbol) - rank(b.symbol) ||
        grade(a) - grade(b) ||
        a.score - b.score,
    );
  function card(base: Chord, idx: number) {
    const c: Chord = loops ? base : (courseShapes.get(base.symbol) ?? base);
    return (
      <button
        key={c.symbol}
        className="shape"
        onClick={() => {
          show(c);
          dialog.current?.showModal();
        }}
      >
        {loops && <em>{idx + 1}</em>}
        <b>{c.symbol}</b>
        <span>{en ? c.en : c.pt}</span>
        <Diagram c={c} en={en} />
        {!loops && (
          <small className="difficulty" data-rank={grade(c)}>
            {levels[grade(c)][+en]}
          </small>
        )}
      </button>
    );
  }
  return (
    <section className={loops ? "library single" : "library"}>
      <div className="picker">
        {(en ? ["Chords", "Turnarounds"] : ["Acordes", "Quadradinhos"]).map(
          (n, i) => (
            <button
              key={n}
              aria-pressed={loops === !!i}
              onClick={() => {
                mode(!!i);
                storeChoice("loops", String(!!i));

                scroll.current?.scrollTo(0, 0);
              }}
            >
              {n}
            </button>
          ),
        )}
      </div>
      {!loops && (
        <label>
          <Search size={17} />
          <input
            aria-label={en ? "Find a chord" : "Buscar acorde"}
            placeholder={
              en ? "Search by symbol or name" : "Buscar por cifra ou nome"
            }
            value={query}
            onChange={(e) => {
              search(e.target.value);
              scroll.current?.scrollTo(0, 0);
            }}
          />
          {query && (
            <button
              aria-label={en ? "Clear" : "Limpar"}
              onClick={() => search("")}
            >
              <X size={17} />
            </button>
          )}
        </label>
      )}
      {loops && (
        <div
          className="groups"
          role="group"
          aria-label={en ? "Collection" : "Coleção"}
        >
          {["course", "easy", "caged", "all"].map((id, i) => (
            <button
              key={id}
              aria-pressed={collection === id}
              onClick={() => {
                collectionSet(id);
                storeChoice("collection", id);
              }}
            >
              {
                (en
                  ? ["Course", "First", "CAGED", "By key"]
                  : ["Trilha", "Primeiros", "CAGED", "Por tom"])[i]
              }
            </button>
          ))}
        </div>
      )}
      <div className="filters">
        {loops && row && (
          <Choice
            className="sequence"
            label={en ? "Sequence" : "Sequência"}
            value={row.pt}
            options={rows.map((r) => [
              r.pt,
              sequenceTitle(r),
              levels[r.grade][+en],
            ])}
            onChange={choose}
          />
        )}
        {(!loops || collection === "all") && (
          <Choice
            label={en ? "Key" : "Tom"}
            value={String(loops ? loopRoot : root)}
            options={[
              ...(!loops
                ? [
                    ["-1", en ? "All keys" : "Todos os tons"] as [
                      string,
                      string,
                    ],
                  ]
                : []),
              ...roots.map((n, i): [string, string] => [
                String(i),
                en
                  ? n.length > 1
                    ? n + " · " + n.replace("#", " sharp").replace("b", " flat")
                    : n
                  : n + " · " + solfege[i],
              ]),
            ]}
            onChange={(v) => {
              if (loops) loopKey(+v);
              else key(+v);
              storeChoice(loops ? "key" : "chordKey", v);
              scroll.current?.scrollTo(0, 0);
            }}
          />
        )}
        {!loops && (
          <Choice
            label={en ? "Chord type" : "Família"}
            value={quality}
            options={[
              ["*", en ? "All types" : "Todas as famílias"],
              ...families.map(([suffix, pt, name]): [string, string] => [
                suffix,
                root >= 0
                  ? roots[root] +
                    suffix +
                    " · " +
                    (en
                      ? roots[root].replace("#", " sharp").replace("b", " flat")
                      : solfege[root]) +
                    " " +
                    (en ? name : pt)
                  : (suffix ? suffix + " · " : "") + (en ? name : pt),
              ]),
            ]}
            onChange={(v) => {
              filter(v);
              scroll.current?.scrollTo(0, 0);
            }}
          />
        )}
      </div>
      <div className="profile">
        <small>
          {loops ? (
            <>
              {row.style} ·{" "}
              <span className="difficulty" data-rank={row.grade}>
                {levels[row.grade][+en]}
              </span>
            </>
          ) : (
            (en ? "All levels" : "Todos os níveis") + " · " + items.length
          )}
        </small>
        {loops && training && (
          <div className="lesson-nav">
            <button
              aria-label={en ? "Previous exercise" : "Exercício anterior"}
              disabled={!index}
              onClick={() => choose(rows[index - 1].pt)}
            >
              <ChevronLeft size={18} />
            </button>
            <span>
              {index + 1}/{rows.length}
            </span>
            <button
              aria-label={en ? "Next exercise" : "Próximo exercício"}
              disabled={index === rows.length - 1}
              onClick={() => choose(rows[index + 1].pt)}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        )}
        {loops && tip && (
          <button onClick={() => tips.current?.showModal()}>
            {en ? "Tip" : "Dica"}
          </button>
        )}
      </div>
      <div className="results" ref={scroll}>
        {loops ? (
          <div
            className="cards loopcards"
            onTouchStart={(e) => {
              const touch = e.touches[0];
              swipe.current =
                e.touches.length === 1
                  ? { x: touch.clientX, y: touch.clientY }
                  : null;
            }}
            onTouchCancel={() => {
              swipe.current = null;
            }}
            onTouchEnd={finishSwipe}
          >
            {row.items.map(card)}
          </div>
        ) : items.length ? (
          <>
            {featured.length > 0 && (
              <>
                <h3>{en ? "First chords" : "Primeiros acordes"}</h3>
                <div className="cards">{featured.map(card)}</div>
              </>
            )}
            {others.length > 0 && (
              <>
                <h3>{en ? "More shapes" : "Mais posições"}</h3>
                <div className="cards">{others.map(card)}</div>
              </>
            )}
          </>
        ) : (
          <button
            className="empty"
            onClick={() => {
              filter("*");
              key(-1);
              search("");
            }}
          >
            {en
              ? "No matches. Clear filters"
              : "Sem resultados. Limpar filtros"}
          </button>
        )}
      </div>
      <dialog ref={tips}>
        <div className="flex items-center justify-between">
          <h2>
            {row
              ? sequenceTitle(row)
              : en
                ? "Changing chords"
                : "Troca de acordes"}
          </h2>
          <button
            aria-label={en ? "Close" : "Fechar"}
            onClick={() => tips.current?.close()}
          >
            <X />
          </button>
        </div>
        <p>{tip}</p>
      </dialog>
      <dialog ref={dialog}>
        <div className="flex justify-between items-center">
          <h2>
            {selected.symbol} · {en ? selected.en : selected.pt}
          </h2>
          <button
            aria-label={en ? "Close" : "Fechar"}
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>

        <Diagram c={selected} en={en} />
        <strong>
          {selected.frets
            .map((f, i) => roots[(f + [2, 7, 11, 2][i]) % 12])
            .join(" · ")}
        </strong>
        <p>
          {en
            ? "Left to right, strings 4 to 1. Open circles mean open strings. Press each filled dot at the fret numbered on the left."
            : "Da esquerda para a direita, cordas 4 a 1. O círculo vazio indica corda solta. Pressione cada ponto cheio na casa indicada à esquerda."}
        </p>
        <p>
          {fingering(selected).bars.length > 0
            ? en
              ? "Use one finger to hold the strings under the horizontal bar."
              : "Use um só dedo para pressionar as cordas cobertas pelo traço horizontal."
            : en
              ? "Fingers 1 to 4 run from index to little finger."
              : "Dedos 1 a 4, do indicador ao mínimo."}
        </p>
        {selected.missing?.length ? (
          <small>
            {selected.missing[0] === 0
              ? en
                ? "Root omitted in this voicing."
                : "Esta posição omite a fundamental."
              : en
                ? "Fifth omitted in this voicing."
                : "Esta posição omite a quinta."}
          </small>
        ) : null}
        {!selected.missing?.length &&
          ["9", "m9", "maj9", "7b9", "6/9", "13"].includes(selected.suffix) && (
            <small>
              {en
                ? "The fifth is omitted for four strings."
                : "A quinta foi omitida para caber nas quatro cordas."}
            </small>
          )}
      </dialog>
    </section>
  );
}
