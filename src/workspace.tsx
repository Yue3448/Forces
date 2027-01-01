import { ScaleControl } from "./scaling";
import { useInterfaceText } from "./i18n";
import { lazy, Suspense, useRef } from "react";
const Editor = lazy(() => import("./editor"));
import {
  events,
  helper,
  tools,
  type Preferences,
  type Change,
  type Language,
} from "./integrations";
import { useState, useEffect } from "react";
import {
  Play,
  Check,
  WrapText,
  TextSelect,
  BookOpen,
  NotebookPen,
  History,
  Save as SaveIcon,
  Bookmark,
  Maximize2,
  Minimize2,
  Repeat2,
  Search,
} from "lucide-react";
import type { Sample } from "./statement-conversion";
import type { Library } from "./reader";
import { useStored, keyOf, type Entry } from "./practice";
import { problemId, type Problem, type Snapshot } from "./state";
import { Statement } from "./statement";
import { Verdict } from "./insights";

export type Save = (p: Problem, patch: Partial<Entry>) => boolean;
export function Star({ entry, save }: { entry: Entry; save: Save }) {
  const tr = useInterfaceText();
  return (
    <button
      aria-pressed={!!entry.bookmark}
      aria-label={tr("Bookmark") + " " + problemId(entry.problem)}
      title={tr("Bookmark")}
      onClick={() => save(entry.problem, { bookmark: !entry.bookmark })}
    >
      <Bookmark fill={entry.bookmark ? "currentColor" : "none"} />
    </button>
  );
}
export function Workspace({
  entry: e,
  prefs,
  set,
  scope,
  save,
  data,
  focus,
  toggle,
}: {
  entry: Entry;
  prefs: Preferences;
  set: Change;
  scope: string;
  save: Save;
  data: Snapshot;
  focus: boolean;
  toggle: () => void;
}) {
  const tr = useInterfaceText();
  const p = e.problem;
  const selectAll = useRef<() => void>(() => {});
  const openFind = useRef<() => void>(() => {});
  const language = e.language ?? (e.draft ? "Python" : prefs.language);
  const file = Array.from(scope + keyOf(p))
    .reduce(
      (h, c) =>
        BigInt.asUintN(64, (h ^ BigInt(c.codePointAt(0)!)) * 1099511628211n),
      14695981039346656037n,
    )
    .toString(16)
    .padStart(16, "0");
  const info = { file, language };
  const id = keyOf(p);
  useEffect(() => events.emit("problem", { id }), [id]);
  const [library, storeLibrary, storageError] = useStored<Library>(
    "imports.1." + scope + "." + id,
    { versions: {} },
  );
  const item = library.selected
    ? library.versions[library.selected]
    : undefined;
  const [choice, chooseTest] = useState(0);
  const [reviewed, setReviewed] = useState<Sample[]>([]);
  const testPanel = useRef<HTMLDetailsElement>(null);
  const samples = [...reviewed, ...(item?.batch ? item.tests : [])];
  const sample = samples[choice];
  const input = sample?.input ?? e.input;
  const expected = sample?.output ?? e.expected;
  function update(library: Library) {
    chooseTest(0);
    setReviewed([]);
    return storeLibrary(library);
  }
  const [running, run] = useState(false);
  const [result, display] = useState<{
    status: string;
    output: string;
    error: string;
    source?: string;
    input?: string;
    language: Language;
  }>();
  const [saved, mark] = useState(false);
  function persist(text: string, explicit: boolean) {
    if (!explicit) events.emit("modified", info);
    const ok = save(p, { draft: text, language });
    if (ok) events.emit("saved", { ...info, explicit });
    mark(explicit && ok);
  }
  async function execute() {
    run(true);
    const snapshot = { language, source: e.draft, input };
    try {
      const r = await helper<{ status: string; output: string; error: string }>(
        "runner",
        {
          action: "run",
          ...tools(prefs),
          target: prefs.target,
          warnings: prefs.warnings,
          seconds: prefs.seconds,
          language,
          source: e.draft ?? "",
          input: input ?? "",
        },
      );
      events.emit("tested", { ...info, status: r.status });
      display({ ...snapshot, ...r });
    } catch {
      display({
        ...snapshot,
        status: "Run unavailable",
        error:
          "Check systemd, bubblewrap, language paths and the 64 KiB source + input limit.",
        output: "",
      });
    } finally {
      run(false);
    }
  }
  const [tab, select] = useState("Statement");
  const history = data.submissions.filter(
    (r) => keyOf(r.submission.problem) === keyOf(p),
  );
  function field(
    name: "notes" | "expected" | "actual" | "input",
    label: string,
  ) {
    return (
      <textarea
        aria-label={tr(label)}
        placeholder={tr(label)}
        spellCheck={false}
        value={e[name] ?? ""}
        onChange={(ev) => save(p, { [name]: ev.target.value })}
      />
    );
  }
  function resize(width: number) {
    set({ width: Math.max(28, Math.min(68, Math.round(width))) });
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
            {tr("Revision")}
          </button>
          <select
            aria-label={tr("Local solve status")}
            value={e.mark ?? ""}
            onChange={(ev) => save(p, { mark: ev.target.value })}
          >
            <option value="">{tr("Local · unmarked")}</option>
            <option value="Independent">{tr("Independent")}</option>
            <option value="Assisted">{tr("Assisted")}</option>
          </select>
          <button onClick={toggle} title={prefs.keys.Focus}>
            {focus ? <Minimize2 /> : <Maximize2 />}
            {tr(focus ? "Exit focus" : "Focus")}
          </button>
        </div>
      </div>

      <div className="split">
        {!focus && (
          <>
            <section
              data-statement-panel={tab === "Statement" ? "" : undefined}
              style={
                {
                  width: prefs.width + "%",
                  "--statement-scale": prefs.statementScale / 100,
                } as React.CSSProperties
              }
            >
              <div className="row tabs">
                {(
                  [
                    ["Statement", BookOpen],
                    ["Notes", NotebookPen],
                    ["Official history", History],
                  ] as const
                ).map(([t, Icon]) => (
                  <button
                    key={t}
                    title={tr(t)}
                    aria-label={tr(t)}
                    aria-pressed={t === tab}
                    onClick={() => select(t)}
                  >
                    <Icon />
                    <span>{tr(t)}</span>
                  </button>
                ))}
                {tab === "Statement" && (
                  <ScaleControl scale="statementScale" {...{ prefs, set }} />
                )}
              </div>
              {tab === "Official history" ? (
                <div className="scroll">
                  <p>
                    {tr("Observed on Codeforces · unrelated to this draft")}
                  </p>
                  {history.map(({ submission: s }) => (
                    <p key={s.id}>
                      #{s.id} <Verdict s={s} />
                    </p>
                  ))}
                  {!history.length && <p>{tr("No observed submissions.")}</p>}
                </div>
              ) : tab === "Notes" ? (
                field("notes", "Personal notes")
              ) : (
                <Statement
                  library={library}
                  update={update}
                  scope={scope}
                  onTransferTests={(cases) => {
                    setReviewed(cases);
                    chooseTest(0);
                    if (testPanel.current) testPanel.current.open = true;
                  }}
                  problem={p}
                  notes={() => select("Notes")}
                />
              )}
            </section>
            <div
              role="separator"
              aria-label={tr("Statement width")}
              aria-orientation="vertical"
              aria-valuenow={prefs.width}
              aria-valuemin={28}
              aria-valuemax={68}
              tabIndex={0}
              onKeyDown={(ev) => {
                if (["ArrowLeft", "ArrowRight"].includes(ev.key))
                  resize(prefs.width + (ev.key === "ArrowLeft" ? -2 : 2));
              }}
              onPointerDown={(ev) => {
                ev.preventDefault();
                ev.currentTarget.focus();
                ev.currentTarget.setPointerCapture(ev.pointerId);
              }}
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
            <select
              aria-label={tr("Draft language")}
              value={language}
              onChange={(ev) => {
                mark(false);
                save(p, { language: ev.target.value as Language });
              }}
            >
              <option value="Python">Python · .py</option>
              <option value="Kotlin">Kotlin · .kt</option>
            </select>
            <button
              id="saveDraft"
              aria-label={tr(saved ? "Saved" : "Save")}
              title={tr("Save") + " · " + prefs.keys.Save}
              onClick={() => persist(e.draft ?? "", true)}
            >
              {saved ? <Check /> : <SaveIcon />}
              <span>{tr(saved ? "Saved" : "Save")}</span>
            </button>
            <button
              title={tr("Wrap")}
              aria-label={tr("Wrap")}
              aria-pressed={prefs.wrap}
              onClick={() => set({ wrap: !prefs.wrap })}
            >
              <WrapText />
              <span>{tr("Wrap")}</span>
            </button>
            <button
              title={tr("Select draft · Ctrl+C")}
              aria-label={tr("Select draft · Ctrl+C")}
              onClick={() => {
                selectAll.current();
              }}
            >
              <TextSelect />
              <span>{tr("Select draft · Ctrl+C")}</span>
            </button>
            <button
              title={tr("Find") + " · Ctrl+F"}
              aria-label={tr("Find")}
              onClick={() => openFind.current()}
            >
              <Search />
              <span>{tr("Find")}</span>
            </button>
            <ScaleControl scale="size" {...{ prefs, set }} />
          </div>
          <Suspense fallback={<p>{tr("Loading editor…")}</p>}>
            <Editor
              selectAll={selectAll}
              openFind={openFind}
              info={info}
              prefs={prefs}
              value={e.draft ?? ""}
              change={(text) => persist(text, false)}
            />
          </Suspense>
          {storageError && (
            <p role="alert">
              {tr(
                "Local import storage unavailable. Changes may not survive restart.",
              )}
            </p>
          )}
          <details ref={testPanel}>
            <summary>
              {tr("Local test")}{" "}
              {sample
                ? tr("· Sample {number}", { number: choice + 1 })
                : e.expected && e.actual
                  ? e.expected === e.actual
                    ? tr("· Pasted match")
                    : tr("· Pasted mismatch")
                  : ""}
            </summary>
            {samples.length > 0 && (
              <select
                aria-label={tr("Test case")}
                value={choice}
                onChange={(ev) => chooseTest(Number(ev.target.value))}
              >
                {samples.map((_, i) => (
                  <option value={i} key={i}>
                    {tr("Sample")} {i + 1}
                  </option>
                ))}
                <option value={-1}>{tr("Personal test")}</option>
              </select>
            )}
            {sample ? (
              <div className="outputs">
                <textarea
                  readOnly
                  aria-label={tr("Sample input")}
                  value={sample.input}
                />
                <textarea
                  readOnly
                  aria-label={tr("Sample expected output")}
                  value={sample.output}
                />
              </div>
            ) : (
              <div className="outputs">
                {field("input", "Standard input")}
                {field("expected", "Expected output")}
                {field("actual", "Pasted output")}
              </div>
            )}
            <div className="row">
              <button
                className="primary"
                disabled={running || !e.draft}
                onClick={execute}
              >
                <Play />
                {tr(running ? "Running…" : "Run locally")}
              </button>
              <small>
                {tr("Own code only · Exact comparison ·")} {prefs.seconds}
                {tr("s")}
              </small>
            </div>
            {!running && result && (
              <div role="status">
                <b>{tr(result.status)}</b>{" "}
                {result.source !== e.draft ||
                result.input !== input ||
                result.language !== language
                  ? tr("· Previous draft or input")
                  : result.status === "exit 0" && expected !== undefined
                    ? expected === result.output
                      ? tr("· Local match")
                      : tr("· Local mismatch")
                    : ""}
                <pre>{result.output}</pre>
                <pre className="stderr">
                  {result.status === "Run unavailable"
                    ? tr(result.error)
                    : result.error}
                </pre>
              </div>
            )}
          </details>
          <div className="line">
            <small>
              {tr("Submit manually on Codeforces · choose")}{" "}
              {language === "Python" ? "Python 3" : "Kotlin"}{" "}
              {tr("· History is unlinked")}
            </small>
            {history[0] && (
              <button
                onClick={() => {
                  if (focus) toggle();
                  select("Official history");
                }}
              >
                {tr("Latest #")}
                {history[0].submission.id} <Verdict s={history[0].submission} />
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
