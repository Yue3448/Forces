import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useInterfaceText } from "./i18n";
import { builtinSnippets, type SnippetEntry } from "./editor-config";
import type { Change, Language, Preferences } from "./integrations";

interface DraftSnippet {
  id?: string;
  prefix: string;
  detail: string;
  language: Language;
  body: string;
}

const emptyDraft: DraftSnippet = {
  prefix: "",
  detail: "",
  language: "Python",
  body: "",
};

export function SnippetManager({
  prefs,
  set,
}: {
  prefs: Preferences;
  set: Change;
}) {
  const tr = useInterfaceText();
  const [editing, setEditing] = useState<DraftSnippet | null>(null);
  const [error, setError] = useState("");
  const disabled = new Set(prefs.disabledSnippets);

  function toggleBuiltin(id: string, enabled: boolean) {
    const next = new Set(prefs.disabledSnippets);
    if (enabled) next.delete(id);
    else next.add(id);
    set({ disabledSnippets: [...next] });
  }

  function toggleCustom(id: string, enabled: boolean) {
    set({
      customSnippets: prefs.customSnippets.map((s) =>
        s.id === id ? { ...s, enabled } : s,
      ),
    });
  }

  function removeCustom(id: string) {
    set({
      customSnippets: prefs.customSnippets.filter((s) => s.id !== id),
    });
    if (editing?.id === id) setEditing(null);
  }

  function submit() {
    if (!editing) return;
    const prefix = editing.prefix.trim();
    if (!prefix) {
      setError(tr("Snippet prefix is required."));
      return;
    }
    if (!editing.body.trim()) {
      setError(tr("Snippet body is required."));
      return;
    }
    const entry: SnippetEntry = {
      id:
        editing.id ??
        `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      prefix,
      label: prefix,
      detail: editing.detail.trim() || undefined,
      language: editing.language,
      body: editing.body,
      enabled: editing.id
        ? (prefs.customSnippets.find((s) => s.id === editing.id)?.enabled ??
          true)
        : true,
      builtin: false,
    };
    const next = editing.id
      ? prefs.customSnippets.map((s) => (s.id === editing.id ? entry : s))
      : [...prefs.customSnippets, entry];
    set({ customSnippets: next });
    setEditing(null);
    setError("");
  }

  return (
    <details className="snippet-manager">
      <summary>{tr("Manage snippets")}</summary>
      <p>
        {tr(
          "Use ${name} or ${} for editable placeholders. Press Tab to jump between fields.",
        )}
      </p>
      <div className="snippet-list">
        {builtinSnippets.map((s) => {
          const on = !disabled.has(s.id);
          return (
            <div className="snippet-row" key={s.id}>
              <div className="snippet-meta">
                <code>{s.prefix}</code>
                <span>{tr(s.detail ?? s.label)}</span>
                <small>
                  {s.language} · {tr("Built-in")}
                </small>
              </div>
              <input
                type="checkbox"
                aria-label={`${tr("Enable snippet")} ${s.language} ${s.prefix}`}
                checked={on}
                onChange={(e) => toggleBuiltin(s.id, e.target.checked)}
              />
            </div>
          );
        })}
        {prefs.customSnippets.map((s) => (
          <div className="snippet-row" key={s.id}>
            <div className="snippet-meta">
              <code>{s.prefix}</code>
              <span>{s.detail || s.label}</span>
              <small>
                {s.language} · {tr("Custom")}
              </small>
            </div>
            <div className="row">
              <button
                type="button"
                aria-label={`${tr("Edit snippet")} ${s.prefix}`}
                title={tr("Edit")}
                onClick={() => {
                  setError("");
                  setEditing({
                    id: s.id,
                    prefix: s.prefix,
                    detail: s.detail ?? "",
                    language: s.language,
                    body: s.body,
                  });
                }}
              >
                <Pencil />
              </button>
              <button
                type="button"
                aria-label={`${tr("Delete snippet")} ${s.prefix}`}
                title={tr("Delete")}
                onClick={() => removeCustom(s.id)}
              >
                <Trash2 />
              </button>
              <input
                type="checkbox"
                aria-label={`${tr("Enable snippet")} ${s.language} ${s.prefix}`}
                checked={s.enabled}
                onChange={(e) => toggleCustom(s.id, e.target.checked)}
              />
            </div>
          </div>
        ))}
      </div>
      {editing ? (
        <div className="snippet-form">
          <div className="row">
            <input
              placeholder={tr("Prefix")}
              aria-label={tr("Snippet prefix")}
              value={editing.prefix}
              onChange={(e) =>
                setEditing({ ...editing, prefix: e.target.value })
              }
            />
            <input
              placeholder={tr("Description")}
              aria-label={tr("Snippet description")}
              value={editing.detail}
              onChange={(e) =>
                setEditing({ ...editing, detail: e.target.value })
              }
            />
            <select
              aria-label={tr("Snippet language")}
              value={editing.language}
              onChange={(e) =>
                setEditing({
                  ...editing,
                  language: e.target.value as Language,
                })
              }
            >
              <option value="Python">Python</option>
              <option value="Kotlin">Kotlin</option>
            </select>
          </div>
          <textarea
            aria-label={tr("Snippet body")}
            placeholder={tr("Snippet body")}
            spellCheck={false}
            rows={4}
            value={editing.body}
            onChange={(e) => setEditing({ ...editing, body: e.target.value })}
          />
          {error && <small role="alert">{error}</small>}
          <div className="row">
            <button type="button" className="primary" onClick={submit}>
              {tr("Save snippet")}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setError("");
              }}
            >
              {tr("Cancel")}
            </button>
          </div>
        </div>
      ) : (
        <div className="row">
          <button
            type="button"
            onClick={() => {
              setError("");
              setEditing({ ...emptyDraft });
            }}
          >
            <Plus />
            {tr("Add snippet")}
          </button>
        </div>
      )}
    </details>
  );
}
