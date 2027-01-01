import { useState, useLayoutEffect, useRef, type RefObject } from "react";
import {
  Copy,
  FlaskConical,
  Play,
  Plus,
  RotateCcw,
  Square,
  Trash2,
} from "lucide-react";
import type { RuntimeProfile } from "./code-language";
import { useInterfaceText } from "./i18n";
import type { FileInfo, Preferences } from "./integrations";
import type { Entry } from "./practice";
import type { Sample } from "./statement-conversion";
import { Traceback } from "./traceback";
import { useSuite } from "./use-suite";
import {
  compareOutput,
  lastFailed,
  difference,
  personalCases,
  resultLabel,
  retryable,
  sampleCases,
  sameRun,
  type LocalCase,
  type Mode,
} from "./local-tests";
import "./test-panel.css";

function marked(text: string, index: number, visible: boolean) {
  const show = (s: string) =>
    visible
      ? s
          .replace(/ /g, "·")
          .replace(/\t/g, "→")
          .replace(/\r/g, "␍")
          .replace(/\n/g, "↵\n")
      : s;
  const char = Array.from(text.slice(index, index + 2))[0] ?? "";
  const mark =
    char === ""
      ? "EOF"
      : char === " "
        ? "␠"
        : char === "\n"
          ? "↵"
          : char === "\t"
            ? "→"
            : char === "\r"
              ? "␍"
              : char;
  return (
    <>
      {show(text.slice(0, index))}
      <mark>{mark}</mark>
      {char === "\n" ? "\n" : ""}
      {show(text.slice(index + char.length))}
    </>
  );
}

function Diff({
  expected,
  actual,
  mode,
}: {
  expected: string;
  actual: string;
  mode: Mode;
}) {
  const tr = useInterfaceText();
  const [visible, toggle] = useState(true);
  const pair = useRef<HTMLDivElement>(null);
  const delta = difference(expected, actual, mode);
  useLayoutEffect(() => {
    for (const mark of pair.current?.querySelectorAll("mark") ?? []) {
      const pre = mark.parentElement!;
      pre.scrollTop = mark.offsetTop - pre.clientHeight / 2;
    }
  }, [expected, actual, mode, visible]);
  if (!delta) return null;
  const { left, right, index, line, column, token } = delta;
  return (
    <div className="case-diff">
      <div className="case-actions">
        <strong>
          {mode === "Tokens"
            ? tr("First difference at token {token}", { token })
            : tr("First difference at line {line}, column {column}", {
                line,
                column,
              })}
        </strong>
        <label>
          <input
            type="checkbox"
            checked={visible}
            onChange={() => toggle(!visible)}
          />
          {tr("Show spaces")}
        </label>
      </div>
      <div ref={pair} className="case-pair">
        <div>
          <span className="case-diff-label" data-side="expected">
            {tr("Expected output")}
          </span>
          <pre>{marked(left, index, visible)}</pre>
        </div>
        <div>
          <span className="case-diff-label" data-side="actual">
            {tr("Actual output")}
          </span>
          <pre>{marked(right, index, visible)}</pre>
        </div>
      </div>
    </div>
  );
}

export function TestPanel({
  panel,
  entry,
  info,
  prefs,
  runtime,
  goTo,
  samples,
  revision,
  save,
}: {
  panel: RefObject<HTMLDetailsElement | null>;
  entry: Entry;
  info: FileInfo;
  prefs: Preferences;
  runtime: RuntimeProfile;
  goTo: RefObject<(line: number, draft: string) => void>;
  samples: Sample[];
  revision: number;
  save: (patch: Partial<Entry>) => boolean;
}) {
  const tr = useInterfaceText();
  const [choice, choose] = useState({ revision, id: "" });
  const [deleting, confirm] = useState("");
  const personal = personalCases(entry);
  const imported = sampleCases(samples, revision);
  if (!personal.length && !imported.length)
    personal.push({ id: "first", input: "", name: "" });
  const cases = [...imported, ...personal];
  const selected =
    cases.find((t) => choice.revision === revision && t.id === choice.id) ??
    cases[0];
  const mode = entry.comparison ?? "Exact";
  const { report, run, now, busy, stopping, stop, recheck, forget } = useSuite(
    info,
    runtime,
    prefs,
    entry.draft ?? "",
    mode,
    revision,
  );
  const name = (test: LocalCase) =>
    test.sample
      ? tr("Sample") + " " + (imported.indexOf(test) + 1)
      : test.name.trim() ||
        tr("Personal test") + " " + (personal.indexOf(test) + 1);
  const label = (test: LocalCase) => {
    if (busy && report.current === test.id) return "Running…";
    if (report.pending.includes(test.id)) return busy ? "Queued" : "Skipped";
    const record = report.records[test.id];
    return record ? resultLabel(record, test, now) : "Not run";
  };
  const rows = cases.map((test) => ({ test, status: label(test) }));
  const failed = rows.filter((r) => retryable(r.status));
  const retries = cases.filter((test) => lastFailed(report.records[test.id]));
  const matched = rows.filter((r) => r.status === "Matched").length;
  const record = report.records[selected.id];
  const status = label(selected);
  const pasted = selected.actual;
  const stage = record?.stage;
  const runnable =
    runtime.localRunnable && runtime.languageId === info.language.toLowerCase();
  const disabled =
    busy ||
    !entry.draft ||
    !runnable ||
    report.outcome === "cleanup unconfirmed";
  const canCheck =
    !busy &&
    record &&
    status === "Outdated" &&
    sameRun(record, selected, now) &&
    stage.status === "exit 0";
  function select(id: string) {
    choose({ revision, id });
    confirm("");
  }
  function store(next: LocalCase[]) {
    save({
      localCases: next,
      input: undefined,
      expected: undefined,
      actual: undefined,
    });
  }
  function edit(patch: Partial<LocalCase>) {
    store(
      personal.map((test) =>
        test.id === selected.id ? { ...test, ...patch } : test,
      ),
    );
  }
  function add(copy: boolean) {
    const test: LocalCase = {
      id: crypto.randomUUID(),
      name: copy ? name(selected) + " · " + tr("Copy") : "",
      input: copy ? selected.input : "",
      expected: copy ? selected.expected : undefined,
    };
    store([...personal, test]);
    select(test.id);
  }
  function launch(tests: LocalCase[]) {
    if (panel.current) panel.current.open = true;
    void run(tests, name);
  }
  const statusText = (value: string) =>
    value.startsWith("exit ")
      ? tr("Exit code {code}", { code: value.slice(5) })
      : tr(value);
  const toneOf = (value: string) =>
    value === "Matched"
      ? "ok"
      : retryable(value)
        ? "bad"
        : value === "Outdated"
          ? "warn"
          : value === "Running…" || value === "Queued"
            ? "running"
            : "idle";
  const summaryTone = busy
    ? "running"
    : failed.length > 0
      ? "bad"
      : matched > 0 && matched === cases.length
        ? "ok"
        : "idle";
  const buildOutdated =
    report.build &&
    (report.build.source !== now.source || report.build.config !== now.config);
  const buildTone = !report.build
    ? "idle"
    : buildOutdated
      ? "warn"
      : report.build.status === "exit 0"
        ? "ok"
        : "bad";
  return (
    <details className="test-panel" ref={panel}>
      <summary>
        <span className="test-summary-title">
          <FlaskConical />
          {tr("Local tests")} · {cases.length}
        </span>
        <small
          className="test-summary-pill"
          data-tone={summaryTone}
          aria-live="polite"
        >
          {busy
            ? report.current === "compile"
              ? tr("Compiling…")
              : tr("Running…") +
                " " +
                report.pending.length +
                " " +
                tr("remaining")
            : tr("{matched} matched · {failed} failed", {
                matched,
                failed: failed.length,
              })}
        </small>
      </summary>
      <div className="test-toolbar">
        <div className="case-actions">
          <button
            id="runSelected"
            className="primary"
            title={prefs.keys["Run selected"]}
            disabled={disabled}
            onClick={() => launch([selected])}
          >
            <Play />
            {tr("Run selected")}
          </button>
          <button
            id="runAll"
            disabled={disabled}
            title={prefs.keys["Run all"]}
            onClick={() => launch(cases)}
          >
            {tr("Run all")}
          </button>
          {busy ? (
            <button disabled={stopping} onClick={stop}>
              <Square />
              {tr(stopping ? "Stopping…" : "Stop")}
            </button>
          ) : (
            <button
              disabled={disabled || !retries.length}
              onClick={() => launch(retries)}
            >
              <RotateCcw />
              {tr("Retry failed")}
            </button>
          )}
          <select
            aria-label={tr("Comparison")}
            value={mode}
            onChange={(ev) => save({ comparison: ev.target.value as Mode })}
          >
            {(["Exact", "Lines", "Tokens"] as const).map((m) => (
              <option key={m} value={m}>
                {tr(m)}
              </option>
            ))}
          </select>
        </div>
        <small>
          {tr("Own code only")} · {prefs.seconds} {tr("s")} ·{" "}
          {tr(
            mode === "Exact"
              ? "Every character counts."
              : mode === "Lines"
                ? "Ignore CRLF differences and one final newline."
                : "Compare words separated by whitespace.",
          )}
        </small>
      </div>
      {!runnable && (
        <p className="test-target-note">
          {tr("Target only · local run supports Python 3, PyPy 3 and Kotlin")}
        </p>
      )}
      {report.outcome && report.outcome !== "finished" && (
        <p role="alert">
          {tr(report.outcome)} {report.current}
        </p>
      )}
      {report.build && (
        <div className="case-build" data-tone={buildTone}>
          <div className="case-build-head">
            <span>{tr("Compilation")}</span>
            <span className="case-badge" data-tone={buildTone}>
              {buildOutdated ? tr("Outdated") : statusText(report.build.status)}
            </span>
            <span className="case-meta">{report.build.ms} ms</span>
          </div>
          {report.build.error && <pre>{report.build.error}</pre>}
        </div>
      )}
      <div className="case-list" role="group" aria-label={tr("Local tests")}>
        {rows.map(({ test, status }) => {
          const result = report.records[test.id];
          return (
            <button
              key={test.id}
              aria-pressed={test.id === selected.id}
              data-sample={test.sample ? "true" : undefined}
              onClick={() => select(test.id)}
            >
              <span title={name(test)}>{name(test)}</span>
              <span className="case-badge" data-tone={toneOf(status)}>
                {statusText(status)}
              </span>
              <small>{result ? result.stage.ms + " ms" : "—"}</small>
            </button>
          );
        })}
      </div>
      <div className="case-editor">
        <div className="case-actions">
          {!selected.sample && (
            <input
              aria-label={tr("Test name")}
              maxLength={70}
              value={selected.name}
              placeholder={name(selected)}
              onChange={(ev) => edit({ name: ev.target.value })}
            />
          )}
          <button disabled={busy} onClick={() => add(false)}>
            <Plus />
            {tr("Add test")}
          </button>
          <button disabled={busy} onClick={() => add(true)}>
            <Copy />
            {tr("Duplicate")}
          </button>
          {!selected.sample &&
            (deleting === selected.id ? (
              <>
                <button
                  className="case-confirm-delete"
                  disabled={busy}
                  onClick={() => {
                    forget(selected.id);
                    store(personal.filter((t) => t.id !== selected.id));
                    select("");
                  }}
                >
                  {tr("Confirm deletion")}
                </button>
                <button onClick={() => confirm("")}>{tr("Cancel")}</button>
              </>
            ) : (
              <button
                aria-label={tr("Delete")}
                title={tr("Delete")}
                disabled={busy}
                onClick={() => confirm(selected.id)}
              >
                <Trash2 />
              </button>
            ))}
        </div>
        <div className="case-pair">
          <label>
            <span className="case-field-label">{tr("Standard input")}</span>
            <textarea
              spellCheck={false}
              readOnly={selected.sample}
              value={selected.input}
              onChange={(ev) => edit({ input: ev.target.value })}
            />
          </label>
          <label>
            <span className="case-field-label">{tr("Expected output")}</span>
            <textarea
              spellCheck={false}
              readOnly={selected.sample}
              placeholder={tr("Unchecked")}
              value={selected.expected ?? ""}
              onChange={(ev) =>
                edit({ expected: ev.target.value, savedExpected: undefined })
              }
            />
          </label>
        </div>
        {!selected.sample && (
          <div className="case-actions">
            <label>
              <input
                type="checkbox"
                checked={selected.expected !== undefined}
                onChange={(ev) =>
                  edit(
                    ev.target.checked
                      ? {
                          expected: selected.savedExpected ?? "",
                          savedExpected: undefined,
                        }
                      : { expected: undefined, savedExpected: selected.expected },
                  )
                }
              />
              {tr("Check output")}
            </label>
            {selected.expected === "" && (
              <small>{tr("Expect empty output")}</small>
            )}
          </div>
        )}
      </div>
      {stage && (
        <div className="case-result" data-tone={toneOf(status)}>
          <div className="case-actions">
            <span className="case-badge" data-tone={toneOf(status)}>
              {statusText(status)}
            </span>
            <small className="case-meta">
              {stage.ms} ms · {tr(record.mode)}
            </small>
            {canCheck && (
              <button onClick={() => recheck(selected)}>
                {tr("Compare again")}
              </button>
            )}
          </div>
          {status === "Mismatch" && selected.expected !== undefined ? (
            <Diff
              expected={selected.expected}
              actual={stage.output}
              mode={mode}
            />
          ) : (
            <pre>{stage.output || tr("Empty output")}</pre>
          )}
          {status === "Mismatch" && mode !== "Exact" && (
            <details className="raw-output">
              <summary>{tr("Actual output")}</summary>
              <pre>{stage.output}</pre>
            </details>
          )}
          {stage.error && (
            <pre className="stderr">
              {info.language === "Python" && sameRun(record, selected, now) ? (
                <Traceback
                  text={stage.error}
                  draft={record.source}
                  jump={(line) => goTo.current(line, record.source)}
                />
              ) : (
                stage.error
              )}
            </pre>
          )}
        </div>
      )}
      {!selected.sample && (
        <details className="case-paste">
          <summary>
            {tr("Pasted output")}
            {pasted !== undefined
              ? " · " + tr(compareOutput(selected.expected, pasted, mode))
              : ""}
          </summary>
          <textarea
            aria-label={tr("Pasted output")}
            value={pasted ?? ""}
            spellCheck={false}
            onChange={(ev) => edit({ actual: ev.target.value })}
          />
          {pasted !== undefined && selected.expected !== undefined && (
            <Diff expected={selected.expected} actual={pasted} mode={mode} />
          )}
        </details>
      )}
    </details>
  );
}
