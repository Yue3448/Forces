import { useState, useRef } from "react";
import { CodeXml, ListChecks, MapPin } from "lucide-react";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { syntaxTree } from "@codemirror/language";
import { snippet } from "@codemirror/autocomplete";
import { gotoLine, highlightSelectionMatches } from "@codemirror/search";
import {
  diagnosticCount,
  linter,
  openLintPanel,
  type Diagnostic,
} from "@codemirror/lint";
import type { Language, Preferences } from "./integrations";
import { activeSnippets, type SnippetEntry } from "./editor-config";
import { useInterfaceText } from "./i18n";
import "./editor-tools.css";

export function syntaxIssues(state: EditorState, message: string) {
  const issues: Diagnostic[] = [];
  if (state.doc.length > 200_000) return issues;
  const lines = new Set<number>();
  syntaxTree(state).iterate({
    enter(node) {
      if (issues.length >= 50) return false;
      if (!node.type.isError) return;
      const line = state.doc.lineAt(node.from).number;
      if (!lines.has(line)) {
        lines.add(line);
        issues.push({
          from: node.from,
          to: node.to,
          severity: "warning",
          message,
          source: "Python",
        });
      }
    },
  });
  return issues;
}

export function pythonHints(message: string) {
  return linter((view) => syntaxIssues(view.state, message), {
    delay: 500,
    needsRefresh: (u) => syntaxTree(u.startState) !== syntaxTree(u.state),
  });
}

export function editorNavigation() {
  return [
    highlightSelectionMatches({ wholeWords: true, minSelectionLength: 1 }),
    EditorView.domEventHandlers({
      keydown(event, view) {
        if (
          event.ctrlKey &&
          !event.altKey &&
          !event.shiftKey &&
          !event.metaKey &&
          !event.isComposing &&
          (event.code === "KeyG" || event.key.toLowerCase() === "g")
        ) {
          return gotoLine(view);
        }
        return false;
      },
    }),
  ];
}

export function cursorInfo(state: EditorState) {
  const pos = state.selection.main.head;
  const line = state.doc.lineAt(pos);
  return {
    line: line.number,
    column: pos - line.from + 1,
    issues: diagnosticCount(state),
  };
}

export function jumpToLine(view: EditorView, line: number) {
  if (!Number.isInteger(line) || line < 1 || line > view.state.doc.lines)
    return;
  const anchor = view.state.doc.line(line).from;
  view.dispatch({
    selection: { anchor },
    effects: EditorView.scrollIntoView(anchor, { y: "center" }),
  });
  view.focus();
}

export function insertTemplate(view: EditorView, entry: SnippetEntry) {
  const { from, to } = view.state.selection.main;
  const body = entry.builtin
    ? entry.body.replace(/^(?: {4})+/gm, (spaces) =>
        "\t".repeat(spaces.length / 4),
      )
    : entry.body;
  snippet(body)(view, null, from, to);
  view.focus();
}

export function EditorTools({
  instance,
  language,
  prefs,
  cursor,
}: {
  instance: React.RefObject<EditorView | null>;
  language: Language;
  prefs: Preferences;
  cursor: ReturnType<typeof cursorInfo>;
}) {
  const tr = useInterfaceText();
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, search] = useState("");
  const [id, choose] = useState("");
  const entries = activeSnippets(
    language,
    prefs.customSnippets,
    prefs.disabledSnippets,
  ).filter((s) =>
    [s.prefix, s.label, tr(s.detail ?? "")]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const selected = entries.find((s) => s.id === id) ?? entries[0];
  return (
    <div className="editor-tools">
      <button
        type="button"
        title={tr("Go to line") + " · Ctrl+G"}
        aria-label={tr("Go to line")}
        onClick={() => instance.current && gotoLine(instance.current)}
      >
        <MapPin />
        {tr("Ln {line}, Col {column}", { ...cursor })}
      </button>
      {language === "Python" && (
        <button
          type="button"
          data-issues={cursor.issues > 0}
          onClick={() => instance.current && openLintPanel(instance.current)}
        >
          <ListChecks />
          {tr("Syntax hints")} · {cursor.issues}
        </button>
      )}
      <button
        type="button"
        onClick={() => {
          search("");
          choose("");
          dialog.current?.showModal();
          dialog.current?.querySelector("input")?.focus();
        }}
      >
        <CodeXml />
        {tr("Snippets")}
      </button>
      <dialog
        ref={dialog}
        aria-label={tr("Insert snippet")}
        onClose={() => instance.current?.focus()}
      >
        <form
          onSubmit={(ev) => {
            ev.preventDefault();
            if (!selected || !instance.current) return;
            dialog.current?.close();
            insertTemplate(instance.current, selected);
          }}
        >
          <strong>
            {tr("Insert snippet")} · {language}
          </strong>
          <input
            aria-label={tr("Search snippets")}
            placeholder={tr("Search snippets")}
            value={query}
            onChange={(ev) => {
              search(ev.target.value);
              choose("");
            }}
          />
          {selected ? (
            <>
              <select
                aria-label={tr("Snippets")}
                value={selected.id}
                size={Math.min(5, Math.max(2, entries.length))}
                onChange={(ev) => choose(ev.target.value)}
              >
                {entries.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.prefix} · {tr(s.detail || s.label)}
                  </option>
                ))}
              </select>
              <pre>{selected.body}</pre>
            </>
          ) : (
            <p>
              {tr("No matching snippets. Manage snippets in Editor settings.")}
            </p>
          )}
          <div className="row">
            <button type="button" onClick={() => dialog.current?.close()}>
              {tr("Cancel")}
            </button>
            <button type="submit" className="primary" disabled={!selected}>
              {tr("Insert snippet")}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
