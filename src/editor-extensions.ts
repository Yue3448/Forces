import {
  autocompletion,
  closeBrackets,
  acceptCompletion,
  closeCompletion,
  completeAnyWord,
  completeFromList,
  ifNotIn,
  nextSnippetField,
  prevSnippetField,
  clearSnippet,
  snippetCompletion,
  snippetKeymap,
  type Completion,
  type CompletionSource,
} from "@codemirror/autocomplete";
import {
  HighlightStyle,
  StreamLanguage,
  syntaxHighlighting,
  syntaxTree,
  type LanguageSupport,
} from "@codemirror/language";
import { python, pythonLanguage } from "@codemirror/lang-python";
import { kotlin } from "@codemirror/legacy-modes/mode/clike";
import {
  EditorSelection,
  EditorState,
  Prec,
  RangeSetBuilder,
  type Extension,
} from "@codemirror/state";
import {
  Decoration,
  EditorView,
  layer,
  RectangleMarker,
  ViewPlugin,
  type DecorationSet,
  type ViewUpdate,
} from "@codemirror/view";
import { tags } from "@lezer/highlight";
import {
  activeSnippets,
  normalizeSnippetIndent,
  type SnippetEntry,
} from "./editor-config";
import type { Language } from "./integrations";

const COMMENT_NODES = new Set([
  "Comment",
  "comment",
  "LineComment",
  "BlockComment",
]);

const STRING_NODES = new Set([
  "String",
  "FormatString",
  "string",
  "string.special",
  "string.special.path",
  "character",
  "regexp",
]);

const DONT_COMPLETE_PYTHON = [
  "String",
  "FormatString",
  "Comment",
  "PropertyName",
];

const DONT_COMPLETE_KOTLIN = ["string", "comment", "character", "regexp"];

const OPEN_TO_CLOSE: Record<string, string> = {
  "(": ")",
  "[": "]",
  "{": "}",
};

const CLOSE_TO_OPEN: Record<string, string> = {
  ")": "(",
  "]": "[",
  "}": "{",
};

const PYTHON_STRING_PREFIXES = [
  "f",
  "fr",
  "rf",
  "r",
  "u",
  "b",
  "br",
  "rb",
  "F",
  "FR",
  "RF",
  "R",
  "U",
  "B",
  "BR",
  "RB",
];

const PYTHON_KEYWORDS: readonly Completion[] = [
  "and",
  "as",
  "assert",
  "async",
  "await",
  "break",
  "case",
  "continue",
  "del",
  "elif",
  "else",
  "except",
  "finally",
  "global",
  "in",
  "is",
  "lambda",
  "match",
  "nonlocal",
  "not",
  "or",
  "pass",
  "raise",
  "return",
  "with",
  "yield",
].map((label) => ({ label, type: "keyword", boost: -1 }));

const RAINBOW_MAX_DOC_CHARS = 200_000;
const RAINBOW_COLORS = 5;

export interface RainbowBracketMark {
  from: number;
  to: number;
  depth: number;
  unmatched: boolean;
}

const rainbowMarks = Array.from({ length: RAINBOW_COLORS }, (_, depth) =>
  Decoration.mark({ class: `cm-rainbow-${depth}` }),
);
const unmatchedMark = Decoration.mark({ class: "cm-rainbow-unmatched" });

function isBackslashEscaped(doc: EditorState["doc"], pos: number): boolean {
  let slashes = 0;
  let i = pos - 1;
  while (i >= 0 && doc.sliceString(i, i + 1) === "\\") {
    slashes++;
    i--;
  }
  return slashes % 2 === 1;
}

function isInFormatReplacement(state: EditorState, pos: number): boolean {
  const node = syntaxTree(state).resolveInner(pos, -1);
  for (let cur = node; cur; cur = cur.parent!) {
    if (cur.name === "FormatReplacement") return true;
    if (cur.name === "FormatString") return false;
  }
  return false;
}

export function shouldSkipAutoClose(
  state: EditorState,
  pos: number,
  ch: string,
): boolean {
  if (isBackslashEscaped(state.doc, pos)) return true;
  const tree = syntaxTree(state);
  const before = tree.resolveInner(pos, -1);
  if (COMMENT_NODES.has(before.name)) return true;
  if (OPEN_TO_CLOSE[ch]) {
    if (STRING_NODES.has(before.name)) {
      if (before.name === "FormatString" && isInFormatReplacement(state, pos)) {
        return false;
      }
      return true;
    }
  }
  return false;
}

/**
 * Guard native closeBrackets so comments, escaped characters and string
 * interiors insert the literal character instead of auto-closing pairs.
 */
export function closeBracketsGuard(): Extension {
  return Prec.highest(
    EditorView.inputHandler.of((view, from, to, insert) => {
      if (view.state.readOnly || view.compositionStarted) return false;
      if (from !== to || insert.length !== 1) return false;
      if (
        !OPEN_TO_CLOSE[insert] &&
        insert !== "'" &&
        insert !== '"' &&
        insert !== "`"
      )
        return false;
      const sel = view.state.selection.main;
      if (!sel.empty || sel.from !== from) return false;
      if (!shouldSkipAutoClose(view.state, from, insert)) return false;
      view.dispatch({
        changes: { from, to, insert },
        selection: EditorSelection.cursor(from + insert.length),
        scrollIntoView: true,
        userEvent: "input.type",
      });
      return true;
    }),
  );
}

export function closeBracketsConfigExtension(
  language: Language,
  autoCloseBrackets: boolean,
  autoCloseQuotes: boolean,
): Extension {
  const brackets: string[] = [];
  if (autoCloseBrackets) brackets.push("(", "[", "{");
  if (autoCloseQuotes) {
    brackets.push("'", '"');
    if (language === "Python") brackets.push("'''", '"""');
    if (language === "Kotlin") brackets.push('"""', "`");
  }
  return Prec.high(
    EditorState.languageData.of(() => [
      {
        closeBrackets: {
          brackets,
          stringPrefixes: language === "Python" ? PYTHON_STRING_PREFIXES : [],
        },
      },
    ]),
  );
}

export function closeBracketsExtension(
  language: Language,
  autoCloseBrackets: boolean,
  autoCloseQuotes: boolean,
): Extension {
  if (!autoCloseBrackets && !autoCloseQuotes) return [];
  return [
    closeBracketsConfigExtension(language, autoCloseBrackets, autoCloseQuotes),
    closeBracketsGuard(),
    closeBrackets(),
  ];
}

function scanTextSpan(
  doc: EditorState["doc"],
  from: number,
  to: number,
  stack: { ch: string; pos: number; depth: number }[],
  marks: RainbowBracketMark[],
) {
  if (to <= from) return;
  const text = doc.sliceString(from, to);
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (OPEN_TO_CLOSE[ch]) {
      stack.push({ ch, pos: from + i, depth: stack.length });
    } else if (CLOSE_TO_OPEN[ch]) {
      const expected = CLOSE_TO_OPEN[ch];
      const pos = from + i;
      const top = stack[stack.length - 1];
      if (top && top.ch === expected) {
        stack.pop();
        marks.push({
          from: top.pos,
          to: top.pos + 1,
          depth: top.depth,
          unmatched: false,
        });
        marks.push({
          from: pos,
          to: pos + 1,
          depth: top.depth,
          unmatched: false,
        });
      } else {
        // Look deeper so a single unclosed opener doesn't break outer colors.
        let matchIdx = -1;
        for (let j = stack.length - 1; j >= 0; j--) {
          if (stack[j].ch === expected) {
            matchIdx = j;
            break;
          }
        }
        if (matchIdx >= 0) {
          for (let j = stack.length - 1; j > matchIdx; j--) {
            const un = stack.pop()!;
            marks.push({
              from: un.pos,
              to: un.pos + 1,
              depth: un.depth,
              unmatched: true,
            });
          }
          const opener = stack.pop()!;
          marks.push({
            from: opener.pos,
            to: opener.pos + 1,
            depth: opener.depth,
            unmatched: false,
          });
          marks.push({
            from: pos,
            to: pos + 1,
            depth: opener.depth,
            unmatched: false,
          });
        } else {
          marks.push({ from: pos, to: pos + 1, depth: 0, unmatched: true });
        }
      }
    }
  }
}

/**
 * Syntax-tree-aware rainbow bracket matcher.
 * Skips strings and comments while still matching brackets inside Python
 * f-string FormatReplacement nodes and StreamLanguage documents (Kotlin, etc.).
 */
export function collectRainbowBrackets(
  state: EditorState,
): RainbowBracketMark[] {
  const len = state.doc.length;
  if (len === 0 || len > RAINBOW_MAX_DOC_CHARS) return [];

  const tree = syntaxTree(state);
  const marks: RainbowBracketMark[] = [];
  const stack: { ch: string; pos: number; depth: number }[] = [];

  if (tree.topNode.name === "Script" || tree.topNode.name === "Program") {
    // Lezer tree with literal bracket token nodes (Python, and future Lezer grammars).
    let pos = 0;
    tree.iterate({
      enter(node) {
        if (COMMENT_NODES.has(node.name)) return false;
        if (node.name === "String") return false;
        if (node.name === "FormatString") {
          // Descend so FormatReplacement `{...}` nodes are colored, ignoring raw string text.
          return true;
        }
        if (
          node.name.length === 1 &&
          (OPEN_TO_CLOSE[node.name] || CLOSE_TO_OPEN[node.name])
        ) {
          scanTextSpan(state.doc, node.from, node.to, stack, marks);
          pos = node.to;
          return false;
        }
        return true;
      },
    });
    void pos;
  } else {
    // StreamLanguage (Kotlin, future legacy modes): skip string/comment spans, scan gaps.
    const skipped: [number, number][] = [];
    tree.iterate({
      enter(node) {
        if (COMMENT_NODES.has(node.name) || STRING_NODES.has(node.name)) {
          skipped.push([node.from, node.to]);
          return false;
        }
        return true;
      },
    });
    let cursor = 0;
    for (const [sFrom, sTo] of skipped) {
      if (sFrom > cursor) scanTextSpan(state.doc, cursor, sFrom, stack, marks);
      if (sTo > cursor) cursor = sTo;
    }
    if (cursor < len) scanTextSpan(state.doc, cursor, len, stack, marks);
  }

  for (const un of stack) {
    marks.push({
      from: un.pos,
      to: un.pos + 1,
      depth: un.depth,
      unmatched: true,
    });
  }
  marks.sort((a, b) => a.from - b.from);
  return marks;
}

function buildRainbowDecorations(
  view: EditorView,
  allMarks: RainbowBracketMark[],
): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  const ranges = view.visibleRanges;
  if (!ranges.length || !allMarks.length) return builder.finish();
  let rIdx = 0;
  for (const mark of allMarks) {
    while (rIdx < ranges.length && ranges[rIdx].to < mark.from) rIdx++;
    if (rIdx >= ranges.length) break;
    if (mark.to <= ranges[rIdx].from) continue;
    builder.add(
      mark.from,
      mark.to,
      mark.unmatched
        ? unmatchedMark
        : rainbowMarks[mark.depth % RAINBOW_COLORS],
    );
  }
  return builder.finish();
}

export function rainbowBracketsExtension(): Extension {
  return ViewPlugin.fromClass(
    class {
      marks: RainbowBracketMark[];
      decorations: DecorationSet;
      constructor(view: EditorView) {
        this.marks = collectRainbowBrackets(view.state);
        this.decorations = buildRainbowDecorations(view, this.marks);
      }
      update(update: ViewUpdate) {
        const treeChanged =
          syntaxTree(update.startState) !== syntaxTree(update.state);
        if (update.docChanged || treeChanged) {
          this.marks = collectRainbowBrackets(update.state);
          this.decorations = buildRainbowDecorations(update.view, this.marks);
        } else if (update.viewportChanged) {
          this.decorations = buildRainbowDecorations(update.view, this.marks);
        }
      }
    },
    { decorations: (v) => v.decorations },
  );
}

function leadingColumns(text: string, tabSize: number): number {
  let col = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === " ") col++;
    else if (ch === "\t") col += tabSize - (col % tabSize);
    else break;
  }
  return col;
}

function indentGuidesLayer(): Extension {
  return layer({
    above: false,
    class: "cm-indent-guides",
    update(update) {
      return (
        update.docChanged ||
        update.viewportChanged ||
        update.selectionSet ||
        update.geometryChanged
      );
    },
    markers(view) {
      const markers: RectangleMarker[] = [];
      const tabSize = view.state.tabSize || 4;
      const charWidth = view.defaultCharacterWidth;
      if (!charWidth || !view.visibleRanges.length) return markers;
      const doc = view.state.doc;
      const contentStyle = getComputedStyle(view.contentDOM);
      const paddingLeft = parseFloat(contentStyle.paddingLeft) || 10;
      const baseLeft = view.scrollDOM.scrollLeft;

      // Determine active line indent guide column.
      const cursorLine = doc.lineAt(view.state.selection.main.head);
      const cursorCols = cursorLine.text.trim()
        ? leadingColumns(cursorLine.text, tabSize)
        : 0;
      let activeCol = -1;
      if (cursorCols >= tabSize) {
        activeCol = Math.floor(cursorCols / tabSize) * tabSize;
        if (cursorLine.text.trim()) {
          // Highlight the guide immediately enclosing the current line's block.
          activeCol = Math.max(0, activeCol - tabSize);
        }
      }

      const firstLine = doc.lineAt(view.visibleRanges[0].from).number;
      const lastLine = doc.lineAt(
        view.visibleRanges[view.visibleRanges.length - 1].to,
      ).number;

      // Precompute indentation columns with blank-line propagation.
      const lineIndents: number[] = new Array(lastLine - firstLine + 1);
      for (let ln = firstLine; ln <= lastLine; ln++) {
        const text = doc.line(ln).text;
        lineIndents[ln - firstLine] = text.trim()
          ? leadingColumns(text, tabSize)
          : -1;
      }
      for (let i = 0; i < lineIndents.length; i++) {
        if (lineIndents[i] !== -1) continue;
        let prev = 0;
        for (let p = i - 1; p >= 0; p--) {
          if (lineIndents[p] >= 0) {
            prev = lineIndents[p];
            break;
          }
        }
        let next = 0;
        for (let n = i + 1; n < lineIndents.length; n++) {
          if (lineIndents[n] >= 0) {
            next = lineIndents[n];
            break;
          }
        }
        lineIndents[i] = Math.min(prev, next);
      }

      const scrollRect = view.scrollDOM.getBoundingClientRect();
      const contentRect = view.contentDOM.getBoundingClientRect();
      const originX =
        contentRect.left - scrollRect.left + paddingLeft - baseLeft;

      for (let ln = firstLine; ln <= lastLine; ln++) {
        const cols = lineIndents[ln - firstLine];
        if (cols < tabSize) continue;
        const line = doc.line(ln);
        const block = view.lineBlockAt(line.from);
        for (let c = 0; c < cols; c += tabSize) {
          const isActive = c === activeCol;
          const x = originX + c * charWidth;
          markers.push(
            new RectangleMarker(
              isActive ? "cm-indent-guide-active" : "cm-indent-guide",
              x,
              block.top,
              1,
              block.height,
            ),
          );
        }
      }
      return markers;
    },
  });
}

export function indentGuidesExtension(): Extension {
  return indentGuidesLayer();
}

export function createSnippetSource(
  language: Language,
  customSnippets: readonly SnippetEntry[],
  disabledSnippets: readonly string[],
  insertSpaces: boolean,
  tabs: number,
): CompletionSource {
  const entries = activeSnippets(language, customSnippets, disabledSnippets);
  const completions: Completion[] = entries.map((s) =>
    snippetCompletion(normalizeSnippetIndent(s.body, insertSpaces, tabs), {
      label: s.prefix,
      detail: s.detail || s.label,
      type: "text",
      boost: 2,
    }),
  );
  const blocked =
    language === "Python" ? DONT_COMPLETE_PYTHON : DONT_COMPLETE_KOTLIN;
  return ifNotIn(blocked, completeFromList(completions));
}

export function createLanguageExtension(
  language: Language,
  enableSnippets: boolean,
  customSnippets: readonly SnippetEntry[],
  disabledSnippets: readonly string[],
  insertSpaces: boolean,
  tabs: number,
): Extension {
  const extensions: Extension[] = [];
  if (language === "Python") {
    const lang: LanguageSupport = python();
    extensions.push(
      lang,
      pythonLanguage.data.of({
        autocomplete: ifNotIn(
          DONT_COMPLETE_PYTHON,
          completeFromList(PYTHON_KEYWORDS),
        ),
      }),
    );
    if (enableSnippets) {
      extensions.push(
        pythonLanguage.data.of({
          autocomplete: createSnippetSource(
            "Python",
            customSnippets,
            disabledSnippets,
            insertSpaces,
            tabs,
          ),
        }),
      );
    }
  } else {
    const kt = StreamLanguage.define(kotlin);
    extensions.push(
      kt,
      kt.data.of({
        autocomplete: ifNotIn(DONT_COMPLETE_KOTLIN, completeAnyWord),
      }),
    );
    if (enableSnippets) {
      extensions.push(
        kt.data.of({
          autocomplete: createSnippetSource(
            "Kotlin",
            customSnippets,
            disabledSnippets,
            insertSpaces,
            tabs,
          ),
        }),
      );
    }
  }
  return extensions;
}

export function createAutocompletionExtension(
  enabled: boolean,
  activateOnTyping: boolean,
): Extension {
  if (!enabled) return [];
  return [
    autocompletion({
      activateOnTyping,
      defaultKeymap: true,
      icons: true,
      maxRenderedOptions: 40,
      optionClass: (c) => `cm-completion-type-${c.type ?? "text"}`,
    }),
    snippetKeymap.of([
      {
        key: "Tab",
        run: (view) => acceptCompletion(view) || nextSnippetField(view),
        shift: prevSnippetField,
      },
      {
        key: "Escape",
        run: (view) => closeCompletion(view) || clearSnippet(view),
      },
    ]),
  ];
}

export const rosePineHighlight = HighlightStyle.define([
  {
    tag: [
      tags.keyword,
      tags.modifier,
      tags.controlKeyword,
      tags.definitionKeyword,
      tags.moduleKeyword,
    ],
    color: "var(--accent)",
  },
  { tag: [tags.string, tags.regexp, tags.character], color: "var(--green)" },
  { tag: [tags.number, tags.bool, tags.atom, tags.null], color: "var(--gold)" },
  { tag: tags.comment, color: "var(--muted)", fontStyle: "italic" },
  {
    tag: [
      tags.typeName,
      tags.className,
      tags.function(tags.variableName),
      tags.function(tags.definition(tags.variableName)),
      tags.special(tags.variableName),
    ],
    color: "var(--blue)",
  },
  { tag: [tags.operatorKeyword, tags.operator], color: "var(--muted)" },
  { tag: [tags.meta, tags.annotation], color: "var(--gold)" },
  { tag: [tags.propertyName], color: "var(--text)" },
  { tag: [tags.invalid], color: "var(--red)" },
]);

export function createThemeExtension(
  syntax: string,
  lineHeight: number,
): Extension {
  return [
    syntax === "Plain" ? [] : syntaxHighlighting(rosePineHighlight),
    EditorView.theme({
      "&": { fontSize: "var(--draft-size)" },
      ".cm-scroller": {
        fontFamily: "inherit",
        lineHeight: String(lineHeight),
      },
      ".cm-tooltip, .cm-panel": { fontSize: "inherit" },
    }),
  ];
}
