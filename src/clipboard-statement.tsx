import { ClipboardInspector } from "./clipboard-inspector";
import { MathReview } from "./math-review";
import { invoke } from "@tauri-apps/api/core";
import { ClipboardPaste, ExternalLink, Pencil, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useInterfaceText } from "./i18n";
import {
  convertStatement,
  samplePairs,
  type Clip,
  type Sample,
  type StatementLanguage,
} from "./statement-conversion";
import { StatementMarkdown } from "./statement-markdown";
import type { Problem } from "./state";

type Version = {
  language: StatementLanguage;
  markdown: string;
  original: string;
  html?: string | null;
};
type Draft = Version & {
  importing?: boolean;
  reprocessed?: boolean;
  fallback?: boolean;
  partial?: boolean;
};
const languages: StatementLanguage[] = ["en", "ru", "unknown"];

function ReviewSamples({
  tests,
  apply,
  cancel,
}: {
  tests: Sample[];
  apply: (tests: Sample[]) => void;
  cancel: () => void;
}) {
  const tr = useInterfaceText();
  const [values, set] = useState(tests);
  return (
    <div className="sample-review">
      <h3>{tr("Review sample tests")}</h3>
      {values.map((test, i) => (
        <fieldset key={i}>
          <legend>
            {tr("Sample")} {i + 1}
          </legend>
          {(["input", "output"] as const).map((field) => (
            <label key={field}>
              {tr(
                field === "input" ? "Sample input" : "Sample expected output",
              )}
              <textarea
                spellCheck={false}
                value={test[field]}
                onChange={(ev) =>
                  set(
                    values.map((v, k) =>
                      k === i ? { ...v, [field]: ev.target.value } : v,
                    ),
                  )
                }
              />
            </label>
          ))}
        </fieldset>
      ))}
      <div className="row">
        <button onClick={() => apply(values)}>{tr("Use in local test")}</button>
        <button onClick={cancel}>{tr("Cancel")}</button>
      </div>
    </div>
  );
}

export function ClipboardStatement({
  problem,
  scope,
  onTransferTests,
}: {
  problem: Problem;
  scope: string;
  onTransferTests: (cases: Sample[]) => void;
}) {
  const tr = useInterfaceText();
  const { contestId, index } = problem;
  const key = useMemo(
    () => ({ scope, contestId, index }),
    [scope, contestId, index],
  );
  const [versions, setVersions] = useState<Version[]>([]);
  const [language, select] = useState<StatementLanguage>("unknown");
  const [draft, setDraft] = useState<Draft>();
  const [view, setView] = useState<"preview" | "source" | "original" | "math">(
    "preview",
  );
  const replace = useRef<HTMLDialogElement>(null);
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [retry, refresh] = useState(0);
  const [message, report] = useState("");
  const button = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    let active = true;
    invoke<Version[]>("list_clipboard_statements", { key })
      .then((rows) => {
        if (active) {
          setVersions(rows);
          select(rows[0]?.language ?? "unknown");
          setReady(true);
          report("");
        }
      })
      .catch(() => {
        if (active)
          report("Cannot read local statements. Retry when sync finishes.");
      });
    return () => {
      active = false;
    };
  }, [key, retry]);
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        e.repeat ||
        !e.ctrlKey ||
        !e.shiftKey ||
        e.metaKey ||
        e.altKey ||
        e.code !== "KeyV" ||
        (e.target instanceof Element &&
          e.target.closest("textarea,input,[contenteditable=true],dialog")) ||
        document.querySelector("dialog[open]")
      )
        return;
      if (button.current && !button.current.disabled) {
        e.preventDefault();
        button.current.click();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  const saved = versions.find((v) => v.language === language);
  const current = draft ?? saved;
  const source = current?.markdown ?? "";
  const samples = useMemo(
    () => (saved ? samplePairs(saved.markdown) : []),
    [saved],
  );
  const languageName = (l: StatementLanguage) =>
    l === "en" ? "English" : l === "ru" ? "Русский" : tr("Language unknown");
  async function paste() {
    setBusy(true);
    report("");
    try {
      const clip = await invoke<Clip>("read_statement_clipboard");
      let converted;
      try {
        converted = convertStatement(clip);
      } catch (error) {
        if (clip.format !== "html") throw error;
        converted = convertStatement(
          await invoke<Clip>("read_statement_clipboard", { plainOnly: true }),
        );
      }
      setDraft({ ...converted, importing: true });
      setView(converted.fallback ? "source" : "preview");
      setReview(false);
    } catch {
      report("No readable clipboard text. Copy up to 1 MiB and try again.");
    } finally {
      setBusy(false);
    }
  }
  function reprocess(version: Version) {
    try {
      const converted = convertStatement(
        version.html
          ? { format: "html", data: version.html }
          : { format: "text", data: version.original },
      );
      setDraft({
        ...converted,
        ...version,
        markdown: converted.markdown,
        reprocessed: true,
      });
      setReview(false);
      report("");
      setView("preview");
    } catch {
      report("Cannot reprocess this copy. Edit Markdown manually.");
    }
  }
  const replacing =
    draft &&
    (draft.reprocessed ||
      (draft.importing && versions.some((v) => v.language === draft.language)));
  async function save() {
    replace.current?.close();
    if (!draft) return;
    setBusy(true);
    report("");
    try {
      await invoke("save_clipboard_statement", {
        key,
        language: draft.language,
        markdown: draft.markdown,
        original: draft.importing ? draft.original : null,
        html: draft.importing ? (draft.html ?? null) : null,
      });
      const version: Version = {
        language: draft.language,
        markdown: draft.markdown,
        original: draft.original,
        html: draft.html,
      };
      setVersions([
        version,
        ...versions.filter((v) => v.language !== version.language),
      ]);
      select(version.language);
      setDraft(undefined);
      setView("preview");
      report("Saved locally");
    } catch {
      report("Cannot save the statement. Your preview is still open.");
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    dialog.current?.close();
    setBusy(true);
    try {
      await invoke("delete_clipboard_statement", { key, language });
      const rest = versions.filter((v) => v.language !== language);
      setVersions(rest);
      select(rest[0]?.language ?? "unknown");
      setView("preview");
      setReview(false);
      report("Statement deleted");
    } catch {
      report("Cannot delete the statement. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="clipboard-statement">
      {!current && ready && (
        <>
          <div className="clipboard-icon">
            <ClipboardPaste />
          </div>
          <h3>{tr("Import problem statement")}</h3>
          <p>
            {tr(
              "Copy the statement in your browser, then paste it here to preview and save an offline copy.",
            )}
          </p>
        </>
      )}
      {!ready && !message && (
        <small role="status">{tr("Loading local copy…")}</small>
      )}
      {ready && !draft && (
        <div className="row">
          <button
            ref={button}
            className={saved ? "" : "primary"}
            onClick={paste}
            disabled={busy}
          >
            <ClipboardPaste />
            {tr(saved ? "Re-import" : "Paste from clipboard")}
          </button>
          <kbd>Ctrl+Shift+V</kbd>
          <ClipboardInspector />
          <button
            disabled={busy}
            onClick={() =>
              void invoke("open_problem_page", { contestId, index }).catch(() =>
                report(
                  "Could not open the default browser. Copy the link below.",
                ),
              )
            }
          >
            <ExternalLink />
            {tr("Open in Codeforces")}
          </button>
        </div>
      )}
      {versions.length > 0 && !draft && (
        <label>
          {tr("Local version")}{" "}
          <select
            value={language}
            disabled={busy}
            onChange={(ev) => {
              select(ev.target.value as StatementLanguage);
              setView("preview");
              setReview(false);
              report("");
            }}
          >
            {versions.map((v) => (
              <option key={v.language} value={v.language}>
                {languageName(v.language)}
              </option>
            ))}
          </select>
        </label>
      )}
      {draft && (
        <div className="import-preview">
          <b>{tr("Statement preview")}</b>
          {draft.importing && (
            <>
              <p>
                {tr(
                  "Save only text you have permission to keep. Check the language, formulas and examples.",
                )}
              </p>
              <label>
                {tr("Import language")}{" "}
                <select
                  value={draft.language}
                  disabled={busy}
                  onChange={(ev) =>
                    setDraft({
                      ...draft,
                      language: ev.target.value as StatementLanguage,
                    })
                  }
                >
                  {languages.map((l) => (
                    <option key={l} value={l}>
                      {languageName(l)}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          {(draft.fallback || draft.partial) && (
            <p>
              {tr(
                "Formatting was incomplete. Review the source before saving.",
              )}
            </p>
          )}
          <div className="row">
            <button
              className="primary"
              disabled={busy || !source.trim()}
              onClick={() =>
                replacing ? replace.current?.showModal() : save()
              }
            >
              {tr(replacing ? "Replace local copy" : "Save")}
            </button>
            <button
              disabled={busy}
              onClick={() => {
                setDraft(undefined);
                setView("preview");
                report("");
              }}
            >
              {tr("Cancel")}
            </button>
          </div>
        </div>
      )}
      <dialog ref={replace} className="confirm-dialog">
        <h3>{tr("Replace saved Markdown and any manual edits?")}</h3>
        <div className="row">
          <button autoFocus onClick={() => replace.current?.close()}>
            {tr("Cancel")}
          </button>
          <button onClick={save}>{tr("Replace local copy")}</button>
        </div>
      </dialog>
      {current && (
        <div className="row">
          <button
            disabled={busy}
            aria-pressed={view === "preview"}
            onClick={() => setView("preview")}
          >
            {tr("Preview Markdown")}
          </button>
          <button
            disabled={busy}
            aria-pressed={view === "source"}
            onClick={() => {
              if (!draft) setDraft({ ...current });
              setView("source");
              setReview(false);
              report("");
            }}
          >
            <Pencil />
            {tr("Edit Markdown")}
          </button>
          <button
            disabled={busy}
            aria-pressed={view === "original"}
            onClick={() => setView("original")}
          >
            {tr("Original import")}
          </button>
          <button
            disabled={busy}
            aria-pressed={view === "math"}
            onClick={() => {
              setView("math");
              setReview(false);
              report("");
            }}
          >
            {tr("Review math formatting")}
          </button>
          {!draft && saved && (
            <button disabled={busy} onClick={() => reprocess(saved)}>
              {tr("Reprocess original")}
            </button>
          )}
        </div>
      )}
      {current &&
        (view === "math" ? (
          <MathReview
            source={source}
            apply={(markdown) => setDraft({ ...current, markdown })}
            close={() => setView("preview")}
          />
        ) : view === "original" ? (
          <label>
            {tr(
              current.html
                ? "Original import (sanitized HTML)"
                : "Original text",
            )}
            <textarea
              className="markdown-source"
              readOnly
              value={current.html ?? current.original}
            />
          </label>
        ) : view === "source" && draft ? (
          <>
            <details className="math-guide">
              <summary>{tr("Math formatting")}</summary>
              <p>{tr("Inline math, subscripts, powers and fractions")}</p>
              <code>{String.raw`$x$ · $a_{i+1}$ · $10^9$ · $\frac{a}{b}$`}</code>
              <p>
                {tr(
                  "For a separate formula, put $$ on its own line above and below it.",
                )}
              </p>
            </details>
            <label>
              {tr("Markdown source")}
              <textarea
                className="markdown-source"
                spellCheck={false}
                disabled={busy}
                value={source}
                onChange={(ev) =>
                  setDraft({ ...draft, markdown: ev.target.value })
                }
              />
            </label>
          </>
        ) : (
          <StatementMarkdown source={source} />
        ))}
      {saved && !draft && (
        <>
          <div className="row">
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(source);
                  report("Copied");
                } catch {
                  report("Open the Markdown source and copy the text.");
                }
              }}
            >
              {tr("Copy Markdown")}
            </button>
            <button disabled={busy} onClick={() => dialog.current?.showModal()}>
              <Trash2 />
              {tr("Delete statement")}
            </button>
            {!!samples.length && !review && (
              <button onClick={() => setReview(true)}>
                {tr("Review sample tests")}
              </button>
            )}
          </div>
          {review && (
            <ReviewSamples
              tests={samples}
              cancel={() => setReview(false)}
              apply={(values) => {
                onTransferTests(values);
                setReview(false);
                report("Samples added to Local test");
              }}
            />
          )}
          <dialog ref={dialog} className="confirm-dialog">
            <h3>{tr("Delete this language version?")}</h3>
            <div className="row">
              <button autoFocus onClick={() => dialog.current?.close()}>
                {tr("Cancel")}
              </button>
              <button onClick={remove}>{tr("Delete statement")}</button>
            </div>
          </dialog>
        </>
      )}
      {message && (
        <p role="status">
          {tr(message)}{" "}
          {!ready && (
            <button onClick={() => refresh(retry + 1)}>{tr("Retry")}</button>
          )}
        </p>
      )}
    </div>
  );
}
