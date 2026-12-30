import { useState } from "react";
import { Bookmark, Maximize2, Minimize2, Repeat2 } from "lucide-react";
import { keyOf, useStored, type Entry } from "./practice";
import { problemId, type Problem, type Snapshot } from "./state";
import { Verdict } from "./insights";

export type Save = (p: Problem, patch: Partial<Entry>) => void;
export function Star({ entry, save }: { entry: Entry; save: Save }) {
  return (
    <button
      aria-pressed={!!entry.bookmark}
      aria-label={"Bookmark " + problemId(entry.problem)}
      title="Bookmark"
      onClick={() => save(entry.problem, { bookmark: !entry.bookmark })}
    >
      <Bookmark fill={entry.bookmark ? "currentColor" : "none"} />
    </button>
  );
}
export function Workspace({
  entry: e,
  save,
  data,
  focus,
  toggle,
}: {
  entry: Entry;
  save: Save;
  data: Snapshot;
  focus: boolean;
  toggle: () => void;
}) {
  const p = e.problem;
  const [prefs, set, error] = useStored("editor", {
    size: 15,
    width: 42,
    wrap: false,
    font: "monospace",
  });
  const [tab, select] = useState("Statement");
  const history = data.submissions.filter(
    (r) => keyOf(r.submission.problem) === keyOf(p),
  );
  function field(
    name: "statement" | "notes" | "expected" | "actual" | "draft",
    label: string,
  ) {
    return (
      <textarea
        aria-label={label}
        placeholder={label}
        spellCheck={false}
        value={e[name] ?? ""}
        onChange={(ev) => save(p, { [name]: ev.target.value })}
      />
    );
  }
  function resize(width: number) {
    set({ ...prefs, width: Math.max(28, Math.min(68, Math.round(width))) });
  }
  return (
    <div className="workspace">
      <div className="line">
        <h2>
          <code>{problemId(p)}</code>
          {p.name}
        </h2>
        <div className="row">
          <Star entry={e} save={save} />
          <button
            aria-pressed={!!e.revision}
            onClick={() => save(p, { revision: !e.revision })}
          >
            <Repeat2 />
            Revision
          </button>
          <select
            aria-label="Local solve status"
            value={e.mark ?? ""}
            onChange={(ev) => save(p, { mark: ev.target.value })}
          >
            <option value="">Local · unmarked</option>
            <option>Independent</option>
            <option>Assisted</option>
          </select>
          <button onClick={toggle} title="Ctrl+Shift+F">
            {focus ? <Minimize2 /> : <Maximize2 />}
            {focus ? "Exit focus" : "Focus"}
          </button>
        </div>
      </div>
      {error && <p role="alert">Editor preferences could not be saved.</p>}
      <div className="split">
        {!focus && (
          <>
            <section style={{ width: prefs.width + "%" }}>
              <div className="row">
                {["Statement", "Notes", "Official history"].map((t) => (
                  <button
                    key={t}
                    aria-pressed={t === tab}
                    onClick={() => select(t)}
                  >
                    {t}
                  </button>
                ))}
              </div>
              {tab === "Official history" ? (
                <div className="scroll">
                  <p>Observed on Codeforces · unrelated to this draft</p>
                  {history.map(({ submission: s }) => (
                    <p key={s.id}>
                      #{s.id} <Verdict s={s} />
                    </p>
                  ))}
                  {!history.length && <p>No observed submissions.</p>}
                </div>
              ) : tab === "Notes" ? (
                field("notes", "Personal notes")
              ) : (
                <>
                  <p>
                    {p.rating ?? "Unrated"} · {p.tags?.join(", ")}{" "}
                  </p>
                  {p.contestId != null && (
                    <input
                      aria-label="Official problem URL"
                      readOnly
                      onFocus={(ev) => ev.target.select()}
                      value={
                        "https://codeforces.com/contest/" +
                        p.contestId +
                        "/problem/" +
                        encodeURIComponent(p.index)
                      }
                    />
                  )}
                  {field(
                    "statement",
                    "Add your own statement text here. Official statements are not imported.",
                  )}
                </>
              )}
            </section>
            <div
              role="separator"
              aria-label="Statement width"
              aria-orientation="vertical"
              aria-valuenow={prefs.width}
              aria-valuemin={28}
              aria-valuemax={68}
              tabIndex={0}
              onKeyDown={(ev) => {
                if (["ArrowLeft", "ArrowRight"].includes(ev.key))
                  resize(prefs.width + (ev.key === "ArrowLeft" ? -2 : 2));
              }}
              onPointerDown={(ev) =>
                ev.currentTarget.setPointerCapture(ev.pointerId)
              }
              onPointerMove={(ev) => {
                if (ev.currentTarget.hasPointerCapture(ev.pointerId)) {
                  const box =
                    ev.currentTarget.parentElement!.getBoundingClientRect();
                  resize(((ev.clientX - box.left) * 100) / box.width);
                }
              }}
            />
          </>
        )}
        <section className="editor">
          <div className="row">
            <b>Draft</b>
            <select
              aria-label="Editor typeface"
              value={prefs.font}
              onChange={(ev) => set({ ...prefs, font: ev.target.value })}
            >
              <option>monospace</option>
              <option>sans-serif</option>
            </select>
            <select
              aria-label="Editor size"
              value={prefs.size}
              onChange={(ev) => set({ ...prefs, size: +ev.target.value })}
            >
              {[12, 14, 15, 16, 18, 20, 24].map((n) => (
                <option key={n} value={n}>
                  {n}px
                </option>
              ))}
            </select>
            <button
              aria-pressed={prefs.wrap}
              onClick={() => set({ ...prefs, wrap: !prefs.wrap })}
            >
              Wrap
            </button>
            <button
              onClick={() => {
                const draft =
                  document.querySelector<HTMLTextAreaElement>(
                    ".source textarea",
                  )!;
                draft.focus();
                draft.select();
              }}
            >
              Select draft · Ctrl+C
            </button>
          </div>
          <div
            className="source"
            style={{
              fontSize: prefs.size,
              fontFamily: prefs.font,
              whiteSpace: prefs.wrap ? "pre-wrap" : "pre",
            }}
          >
            {field("draft", "Write a local draft…")}
          </div>
          <details>
            <summary>
              Local test · compare output{" "}
              {e.expected && e.actual
                ? e.expected === e.actual
                  ? "· Match"
                  : "· Mismatch"
                : ""}
            </summary>
            <div className="outputs">
              {field("expected", "Expected output")}
              {field("actual", "Actual output")}
            </div>
            <small>Exact text comparison only. Code is never run.</small>
          </details>
          <div className="line">
            <small>Submit on Codeforces manually · History is unlinked</small>
            {history[0] && (
              <button
                onClick={() => {
                  if (focus) toggle();
                  select("Official history");
                }}
              >
                Latest #{history[0].submission.id}{" "}
                <Verdict s={history[0].submission} />
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
