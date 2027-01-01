import type { Language } from "./integrations";

export interface SnippetEntry {
  id: string;
  prefix: string;
  label: string;
  detail?: string;
  language: Language;
  body: string;
  enabled: boolean;
  builtin?: boolean;
}

export interface LanguageToolProvider {
  id: string;
  language: Language | string;
  capabilities: {
    completion: boolean;
    snippets: boolean;
    linting: boolean;
    formatting: boolean;
  };
  status: "ready" | "deferred" | "unavailable";
  note: string;
}

export const languageProviders: readonly LanguageToolProvider[] = [
  {
    id: "python-codemirror",
    language: "Python",
    capabilities: {
      completion: true,
      snippets: true,
      linting: false,
      formatting: false,
    },
    status: "ready",
    note: "Native CodeMirror 6 syntax, indentation and non-intrusive identifier completion. Automatic snippet expansion, Ruff linting, formatting and LSP are deferred.",
  },
  {
    id: "kotlin-codemirror",
    language: "Kotlin",
    capabilities: {
      completion: true,
      snippets: true,
      linting: false,
      formatting: false,
    },
    status: "ready",
    note: "Native CodeMirror 6 stream highlighting and non-intrusive identifier completion. Automatic snippet expansion and Kotlin LSP are deferred.",
  },
];

export const builtinSnippets: readonly SnippetEntry[] = [
  {
    id: "py-main",
    prefix: "main",
    label: "main",
    detail: "Main function",
    language: "Python",
    body: 'def main():\n    ${}\n\n\nif __name__ == "__main__":\n    main()',
    enabled: true,
    builtin: true,
  },
  {
    id: "py-ri",
    prefix: "ri",
    label: "ri",
    detail: "Read integer",
    language: "Python",
    body: "${n} = int(input())",
    enabled: true,
    builtin: true,
  },
  {
    id: "py-rli",
    prefix: "rli",
    label: "rli",
    detail: "Read list of integers",
    language: "Python",
    body: "${arr} = list(map(int, input().split()))",
    enabled: true,
    builtin: true,
  },
  {
    id: "py-rmi",
    prefix: "rmi",
    label: "rmi",
    detail: "Read multiple integers",
    language: "Python",
    body: "${a}, ${b} = map(int, input().split())",
    enabled: true,
    builtin: true,
  },
  {
    id: "py-tloop",
    prefix: "tloop",
    label: "tloop",
    detail: "Test case loop",
    language: "Python",
    body: "t = int(input())\nfor _ in range(t):\n    ${}",
    enabled: true,
    builtin: true,
  },
  {
    id: "py-fastio",
    prefix: "fastio",
    label: "fastio",
    detail: "Fast stdin reader",
    language: "Python",
    body: "import sys\ninput = sys.stdin.readline\n${}",
    enabled: true,
    builtin: true,
  },
  {
    id: "kt-main",
    prefix: "main",
    label: "main",
    detail: "Main function",
    language: "Kotlin",
    body: "fun main() {\n    ${}\n}",
    enabled: true,
    builtin: true,
  },
  {
    id: "kt-ri",
    prefix: "ri",
    label: "ri",
    detail: "Read integer",
    language: "Kotlin",
    body: "val ${n} = readln().toInt()",
    enabled: true,
    builtin: true,
  },
  {
    id: "kt-tloop",
    prefix: "tloop",
    label: "tloop",
    detail: "Test case loop",
    language: "Kotlin",
    body: "repeat(readln().toInt()) {\n    ${}\n}",
    enabled: true,
    builtin: true,
  },
];

export const editorExtraDefaults = {
  lineHeight: 1.6,
  lineNumbers: true,
  indentGuides: true,
  activeLine: true,
  rainbowBrackets: true,
  autoCloseBrackets: true,
  autoCloseQuotes: true,
  bracketMatching: true,
  autoIndent: true,
  insertSpaces: true,
  codeFolding: true,
  autocompletion: true,
  activateOnTyping: true,
  snippets: false,
  customSnippets: [] as SnippetEntry[],
  disabledSnippets: [] as string[],
};

export const editorResetDefaults = {
  font: "monospace",
  size: 15,
  tabs: 4,
  wrap: false,
  map: false,
  syntax: "Adaptive",
  ...editorExtraDefaults,
};

export function clampLineHeight(value: unknown): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return editorExtraDefaults.lineHeight;
  return Math.min(2.2, Math.max(1.2, Math.round(num * 10) / 10));
}

export function sanitizeSnippets(raw: unknown): SnippetEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: SnippetEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const s = item as Partial<SnippetEntry>;
    if (
      typeof s.id !== "string" ||
      !s.id.trim() ||
      typeof s.prefix !== "string" ||
      !s.prefix.trim() ||
      typeof s.body !== "string"
    )
      continue;
    const language: Language = s.language === "Kotlin" ? "Kotlin" : "Python";
    out.push({
      id: s.id.trim(),
      prefix: s.prefix.trim(),
      label:
        typeof s.label === "string" && s.label.trim()
          ? s.label.trim()
          : s.prefix.trim(),
      detail: typeof s.detail === "string" ? s.detail.trim() : undefined,
      language,
      body: s.body,
      enabled: s.enabled !== false,
      builtin: false,
    });
  }
  return out;
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

export function restoreEditorPrefs(raw: Record<string, unknown>) {
  const tabs =
    raw.tabs === 2 || raw.tabs === 4 || raw.tabs === 8
      ? raw.tabs
      : typeof raw.tabs === "number" && Number.isFinite(raw.tabs)
        ? Math.min(8, Math.max(1, Math.round(raw.tabs)))
        : 4;
  return {
    tabs,
    lineHeight: clampLineHeight(raw.lineHeight),
    lineNumbers: bool(raw.lineNumbers, editorExtraDefaults.lineNumbers),
    indentGuides: bool(raw.indentGuides, editorExtraDefaults.indentGuides),
    activeLine: bool(raw.activeLine, editorExtraDefaults.activeLine),
    rainbowBrackets: bool(
      raw.rainbowBrackets,
      editorExtraDefaults.rainbowBrackets,
    ),
    autoCloseBrackets: bool(
      raw.autoCloseBrackets,
      editorExtraDefaults.autoCloseBrackets,
    ),
    autoCloseQuotes: bool(
      raw.autoCloseQuotes,
      editorExtraDefaults.autoCloseQuotes,
    ),
    bracketMatching: bool(
      raw.bracketMatching,
      editorExtraDefaults.bracketMatching,
    ),
    autoIndent: bool(raw.autoIndent, editorExtraDefaults.autoIndent),
    insertSpaces: bool(raw.insertSpaces, editorExtraDefaults.insertSpaces),
    codeFolding: bool(raw.codeFolding, editorExtraDefaults.codeFolding),
    autocompletion: bool(
      raw.autocompletion,
      editorExtraDefaults.autocompletion,
    ),
    activateOnTyping: bool(
      raw.activateOnTyping,
      editorExtraDefaults.activateOnTyping,
    ),
    snippets: bool(raw.snippets, editorExtraDefaults.snippets),
    customSnippets: sanitizeSnippets(raw.customSnippets),
    disabledSnippets: Array.isArray(raw.disabledSnippets)
      ? raw.disabledSnippets.filter(
          (id): id is string => typeof id === "string",
        )
      : [],
  };
}

export function activeSnippets(
  language: Language,
  customSnippets: readonly SnippetEntry[],
  disabledSnippets: readonly string[],
): SnippetEntry[] {
  const disabled = new Set(disabledSnippets);
  return [...builtinSnippets, ...customSnippets].filter(
    (s) => s.language === language && s.enabled && !disabled.has(s.id),
  );
}

export function normalizeSnippetIndent(
  body: string,
  insertSpaces: boolean,
  tabs: number,
): string {
  const unit = insertSpaces ? " ".repeat(tabs) : "\t";
  return body.replace(/\t/g, unit);
}
