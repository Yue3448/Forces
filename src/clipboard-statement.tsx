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

type Version = { language: StatementLanguage; markdown: string };
type Draft = Version & {
  original?: string;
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
  const [editing, edit] = useState(false);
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
      setDraft(converted);
      edit(converted.fallback);
      setReview(false);
    } catch {
      report("No readable clipboard text. Copy up to 1 MiB and try again.");
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    if (!draft) return;
    setBusy(true);
    report("");
    try {
      await invoke("save_clipboard_statement", {
        key,
        language: draft.language,
        markdown: draft.markdown,
        original: draft.original ?? null,
      });
      const version = { language: draft.language, markdown: draft.markdown };
      setVersions([
        version,
        ...versions.filter((v) => v.language !== version.language),
      ]);
      select(version.language);
      setDraft(undefined);
      edit(false);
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
          {draft.original !== undefined && (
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
            <button disabled={busy} onClick={() => edit(!editing)}>
              {tr(editing ? "Preview Markdown" : "Edit Markdown")}
            </button>
            <button
              className="primary"
              disabled={busy || !source.trim()}
              onClick={save}
            >
              {tr(
                draft.original !== undefined &&
                  versions.some((v) => v.language === draft.language)
                  ? "Replace local copy"
                  : "Save",
              )}
            </button>
            <button
              disabled={busy}
              onClick={() => {
                setDraft(undefined);
                edit(false);
                report("");
              }}
            >
              {tr("Cancel")}
            </button>
          </div>
        </div>
      )}
      {current &&
        (editing && draft ? (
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
        ) : (
          <StatementMarkdown source={source} />
        ))}
      {saved && !draft && (
        <>
          <div className="row">
            <button
              disabled={busy}
              onClick={() => {
                setDraft({ ...saved });
                edit(true);
                setReview(false);
                report("");
              }}
            >
              <Pencil />
              {tr("Edit Markdown")}
            </button>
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
