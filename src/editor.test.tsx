// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Compartment, EditorSelection, EditorState } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
  undoDepth,
} from "@codemirror/commands";
import { indentUnit } from "@codemirror/language";
import {
  closeBracketsKeymap,
  completionStatus,
  currentCompletions,
  insertBracket,
  startCompletion,
} from "@codemirror/autocomplete";
import { InterfaceLocaleContext } from "./i18n";
import {
  activeSnippets,
  builtinSnippets,
  clampLineHeight,
  editorExtraDefaults,
  normalizeSnippetIndent,
  restoreEditorPrefs,
  sanitizeSnippets,
} from "./editor-config";
import {
  closeBracketsExtension,
  collectRainbowBrackets,
  COMPLETION_MIN_CHARS,
  COMPLETION_TYPING_DELAY_MS,
  createAutocompletionExtension,
  createLanguageExtension,
  createThemeExtension,
  shouldSkipAutoClose,
} from "./editor-extensions";
import { findMatches, searchExtension, setSearchState } from "./editor-search";
import {
  insertTemplate,
  editorNavigation,
  jumpToLine,
  syntaxIssues,
  pythonHints,
} from "./editor-tools";
import { Traceback } from "./traceback";
import { forceLinting, diagnosticCount } from "@codemirror/lint";
import { undo } from "@codemirror/commands";
import { SnippetManager } from "./editor-snippets";
import Editor from "./editor";
import { defaults } from "./integrations";

function makeState(
  doc: string,
  language: "Python" | "Kotlin" = "Python",
  anchor?: number,
  head?: number,
) {
  return EditorState.create({
    doc,
    selection:
      anchor !== undefined
        ? EditorSelection.range(anchor, head ?? anchor)
        : undefined,
    extensions: [
      createLanguageExtension(language),
      closeBracketsExtension(language, true, true),
    ],
  });
}

describe("editor config and snippets", () => {
  it("upgrades older preferences safely and clamps lineHeight and tabs", () => {
    const upgraded = restoreEditorPrefs({ tabs: 2, size: 18 });
    expect(upgraded.tabs).toBe(2);
    expect(upgraded.lineHeight).toBe(1.6);
    expect(upgraded.rainbowBrackets).toBe(true);
    expect(upgraded.autoCloseBrackets).toBe(true);
    expect(upgraded.autoCloseQuotes).toBe(true);
    expect(upgraded.insertSpaces).toBe(true);
    expect(upgraded.snippets).toBe(false);
    expect(editorExtraDefaults.snippets).toBe(false);
    expect(upgraded.customSnippets).toEqual([]);
    expect(upgraded.disabledSnippets).toEqual([]);

    expect(clampLineHeight(0.5)).toBe(1.2);
    expect(clampLineHeight(4)).toBe(2.2);
    expect(clampLineHeight(NaN)).toBe(1.6);
    expect(restoreEditorPrefs({ tabs: 99 }).tabs).toBe(8);
  });

  it("sanitizes custom snippets and filters active snippets by language", () => {
    const custom = sanitizeSnippets([
      {
        id: "c1",
        prefix: "dbg",
        body: "print(${x})",
        language: "Python",
        enabled: true,
      },
      { id: "", prefix: "bad", body: "x" },
      null,
      {
        id: "k1",
        prefix: "ktmain",
        body: "fun main() {\n\t${}\n}",
        language: "Kotlin",
        enabled: true,
      },
    ]);
    expect(custom).toHaveLength(2);
    expect(
      activeSnippets("Python", custom, ["py-ri"]).map((s) => s.prefix),
    ).toContain("dbg");
    expect(
      activeSnippets("Python", custom, ["py-ri"]).map((s) => s.prefix),
    ).not.toContain("ri");
    expect(activeSnippets("Kotlin", custom, []).map((s) => s.prefix)).toEqual([
      "main",
      "ri",
      "tloop",
      "ktmain",
    ]);
  });

  it("normalizes snippet indentation for spaces and tabs", () => {
    const body = "for _ in range(t):\n\tpass";
    expect(normalizeSnippetIndent(body, true, 4)).toBe(
      "for _ in range(t):\n    pass",
    );
    expect(normalizeSnippetIndent(body, true, 2)).toBe(
      "for _ in range(t):\n  pass",
    );
    expect(normalizeSnippetIndent(body, false, 4)).toBe(body);
  });

  it("keeps built-in snippets minimal without algorithm templates", () => {
    expect(activeSnippets("Python", [], []).map((s) => s.prefix)).toEqual([
      "main",
      "ri",
      "rli",
      "rmi",
      "tloop",
      "fastio",
    ]);
  });
});

describe("syntax-tree-aware rainbow brackets", () => {
  it("colors nested Python brackets and ignores strings and comments", () => {
    const doc = 'x = [({"a": "(ignored)"})] # [comment]\n';
    const marks = collectRainbowBrackets(makeState(doc, "Python"));
    // Real pairs: [, (, { ... }, ), ]
    expect(marks).toHaveLength(6);
    expect(marks.every((m) => !m.unmatched)).toBe(true);
    expect(marks.map((m) => m.depth)).toEqual([0, 1, 2, 2, 1, 0]);
  });

  it("colors brackets inside Python f-string replacements", () => {
    const doc = 's = f"v={arr[0]}"\n';
    const marks = collectRainbowBrackets(makeState(doc, "Python"));
    expect(marks).toHaveLength(4);
    expect(marks.map((m) => m.depth)).toEqual([0, 1, 1, 0]);
  });

  it("flags unmatched brackets without breaking surrounding pair depths", () => {
    const doc = "a = ([1, 2)\nb = [3]\n";
    const marks = collectRainbowBrackets(makeState(doc, "Python"));
    const unmatched = marks.filter((m) => m.unmatched);
    expect(unmatched).toHaveLength(1);
    expect(doc.slice(unmatched[0].from, unmatched[0].to)).toBe("[");
    const matched = marks.filter((m) => !m.unmatched);
    expect(matched.map((m) => doc.slice(m.from, m.to))).toEqual([
      "(",
      ")",
      "[",
      "]",
    ]);
    expect(matched.map((m) => m.depth)).toEqual([0, 0, 0, 0]);
  });

  it("skips strings and comments for Kotlin StreamLanguage", () => {
    const doc =
      'fun f(x: Int) {\n    val s = "(not [a])"\n    // {comment}\n    return\n}\n';
    const marks = collectRainbowBrackets(makeState(doc, "Kotlin"));
    expect(marks).toHaveLength(4);
    expect(marks.every((m) => !m.unmatched)).toBe(true);
    expect(marks.map((m) => m.depth)).toEqual([0, 0, 0, 0]);
  });
});

describe("bracket and quote auto-close guards", () => {
  it("skips auto-closing inside comments, escapes and strings", () => {
    const commentState = makeState("# comment", "Python", 9);
    expect(shouldSkipAutoClose(commentState, 9, "(")).toBe(true);
    expect(shouldSkipAutoClose(commentState, 9, '"')).toBe(true);

    const escapedState = makeState("a = \\", "Python", 5);
    expect(shouldSkipAutoClose(escapedState, 5, "'")).toBe(true);

    const stringState = makeState('s = "hello"', "Python", 7);
    expect(shouldSkipAutoClose(stringState, 7, "(")).toBe(true);

    const codeState = makeState("f", "Python", 1);
    expect(shouldSkipAutoClose(codeState, 1, "(")).toBe(false);
    expect(shouldSkipAutoClose(codeState, 1, '"')).toBe(false);

    const kotlinComment = makeState("// test", "Kotlin", 7);
    expect(shouldSkipAutoClose(kotlinComment, 7, "{")).toBe(true);
  });

  it("supports native wrapping, independent toggles and excludes backticks/triple quotes", () => {
    const wrapped = makeState("abc", "Python", 0, 3);
    const tr = insertBracket(wrapped, "(");
    expect(tr?.state.doc.toString()).toBe("(abc)");

    const quotesOnly = EditorState.create({
      doc: "",
      extensions: [
        createLanguageExtension("Python"),
        closeBracketsExtension("Python", false, true),
      ],
    });
    expect(insertBracket(quotesOnly, "(")).toBeNull();
    expect(insertBracket(quotesOnly, '"')?.state.doc.toString()).toBe('""');

    const bracketsOnly = EditorState.create({
      doc: "",
      extensions: [
        createLanguageExtension("Python"),
        closeBracketsExtension("Python", true, false),
      ],
    });
    expect(insertBracket(bracketsOnly, "[")?.state.doc.toString()).toBe("[]");
    expect(insertBracket(bracketsOnly, "{")?.state.doc.toString()).toBe("{}");
    expect(insertBracket(bracketsOnly, "'")).toBeNull();

    // Exclusive pair completion: no backticks in Kotlin or Python
    const kotlinBacktick = makeState("", "Kotlin", 0);
    expect(insertBracket(kotlinBacktick, "`")).toBeNull();
    const pythonBacktick = makeState("", "Python", 0);
    expect(insertBracket(pythonBacktick, "`")).toBeNull();

    // Triple quotes must not auto-close beyond the single pair
    const pythonQuoteCfg = makeState("", "Python", 0).languageDataAt(
      "closeBrackets",
      0,
    )[0] as { brackets?: string[] };
    expect(pythonQuoteCfg.brackets).toEqual(["(", "[", "{", "'", '"']);
    const kotlinQuoteCfg = makeState("", "Kotlin", 0).languageDataAt(
      "closeBrackets",
      0,
    )[0] as { brackets?: string[] };
    expect(kotlinQuoteCfg.brackets).toEqual(["(", "[", "{", "'", '"']);
  });
});

describe("search helper and undo preservation", () => {
  it("finds literal and regex matches and reports invalid regex safely", () => {
    const doc = "foo Foo FOO bar";
    expect(findMatches(doc, "foo", false, false).matches).toHaveLength(3);
    expect(findMatches(doc, "foo", true, false).matches).toHaveLength(1);
    expect(findMatches(doc, "f..", false, true).matches).toHaveLength(3);
    expect(findMatches(doc, "[", false, true).error).toBeDefined();
    expect(findMatches("abc", "(?=a)", false, true).error).toBeUndefined();
  });

  it("preserves undo history when reconfiguring theme via compartments", () => {
    const theme = new Compartment();
    let state = EditorState.create({
      doc: "x = 1",
      extensions: [history(), theme.of(createThemeExtension("Adaptive", 1.6))],
    });
    state = state.update({ changes: { from: 5, insert: " + 2" } }).state;
    expect(undoDepth(state)).toBe(1);
    state = state.update({
      effects: theme.reconfigure(createThemeExtension("Light", 1.8)),
    }).state;
    expect(undoDepth(state)).toBe(1);
    expect(state.doc.toString()).toBe("x = 1 + 2");
  });
});

describe("snippet manager localization", () => {
  it("renders built-in snippets in Russian", () => {
    const html = renderToStaticMarkup(
      <InterfaceLocaleContext.Provider value="ru-RU">
        <SnippetManager prefs={defaults} set={() => {}} />
      </InterfaceLocaleContext.Provider>,
    );
    expect(html).toContain("Управление сниппетами");
    expect(html).toContain("Главная функция");
    expect(html).toContain("Добавить сниппет");
  });
});

function ensureRangeRects() {
  if (typeof Range !== "undefined" && !Range.prototype.getClientRects) {
    Range.prototype.getClientRects = () =>
      ({
        length: 0,
        item: () => null,
        [Symbol.iterator]: function* () {},
      }) as unknown as DOMRectList;
    Range.prototype.getBoundingClientRect = () =>
      ({
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: 0,
        height: 0,
        toJSON: () => ({}),
      }) as DOMRect;
  }
}

function createTestView(
  doc: string,
  language: "Python" | "Kotlin" = "Python",
  options: {
    activateOnTyping?: boolean;
    insertSpaces?: boolean;
    tabs?: number;
  } = {},
) {
  ensureRangeRects();
  const { activateOnTyping = true, insertSpaces = true, tabs = 4 } = options;
  const parent = document.createElement("div");
  document.body.appendChild(parent);
  const view = new EditorView({
    parent,
    doc,
    extensions: [
      history(),
      EditorState.tabSize.of(tabs),
      indentUnit.of(insertSpaces ? " ".repeat(tabs) : "\t"),
      createLanguageExtension(language),
      closeBracketsExtension(language, true, true),
      createAutocompletionExtension(true, activateOnTyping),
      keymap.of([
        ...closeBracketsKeymap,
        indentWithTab,
        ...defaultKeymap,
        ...historyKeymap,
      ]),
    ],
  });
  return {
    view,
    destroy: () => {
      view.destroy();
      parent.remove();
    },
  };
}

function key(
  view: EditorView,
  k: string,
  init: KeyboardEventInit = {},
): KeyboardEvent {
  const keyCodes: Record<string, number> = {
    Tab: 9,
    Enter: 13,
    Escape: 27,
    " ": 32,
  };
  const event = new KeyboardEvent("keydown", {
    key: k,
    code: k === " " ? "Space" : k,
    keyCode: keyCodes[k] ?? 0,
    bubbles: true,
    cancelable: true,
    ...init,
  });
  view.contentDOM.dispatchEvent(event);
  return event;
}

function typeText(view: EditorView, text: string) {
  const { from, to } = view.state.selection.main;
  // Let EditorView inputHandlers (e.g. closeBrackets) run just like browser input.
  let handled = false;
  view.state.facet(EditorView.inputHandler).some((handler) => {
    if (handler(view, from, to, text, () => view.state.update())) {
      handled = true;
      return true;
    }
    return false;
  });
  if (!handled) {
    view.dispatch({
      changes: { from, to, insert: text },
      selection: EditorSelection.cursor(from + text.length),
      userEvent: "input.type",
    });
  }
}

describe("non-intrusive autocompletion behavior", () => {
  it("requires at least 2 characters automatically with a 250-350ms delay", async () => {
    expect(COMPLETION_MIN_CHARS).toBe(2);
    expect(COMPLETION_TYPING_DELAY_MS).toBeGreaterThanOrEqual(250);
    expect(COMPLETION_TYPING_DELAY_MS).toBeLessThanOrEqual(350);

    vi.useFakeTimers();
    const { view, destroy } = createTestView("");
    try {
      typeText(view, "p");
      await vi.advanceTimersByTimeAsync(400);
      expect(completionStatus(view.state)).toBeNull();

      typeText(view, "r");
      // Still within the 300ms activation delay: popup must not be active yet.
      await vi.advanceTimersByTimeAsync(150);
      expect(completionStatus(view.state)).not.toBe("active");
      expect(currentCompletions(view.state)).toEqual([]);

      await vi.advanceTimersByTimeAsync(200);
      expect(completionStatus(view.state)).toBe("active");
      expect(currentCompletions(view.state).map((c) => c.label)).toContain(
        "print",
      );

      // Backspacing below 2 characters closes the popup.
      view.dispatch({
        changes: { from: 1, to: 2, insert: "" },
        selection: EditorSelection.cursor(1),
        userEvent: "delete.backward",
      });
      await vi.advanceTimersByTimeAsync(400);
      expect(completionStatus(view.state)).toBeNull();
    } finally {
      destroy();
      vi.useRealTimers();
    }
  });

  it("allows manual Ctrl+Space activation even for a single character", async () => {
    vi.useFakeTimers();
    const { view, destroy } = createTestView("p");
    try {
      view.dispatch({ selection: EditorSelection.cursor(1) });
      expect(startCompletion(view)).toBe(true);
      await vi.advanceTimersByTimeAsync(100);
      expect(completionStatus(view.state)).toBe("active");
      expect(currentCompletions(view.state).map((c) => c.label)).toContain(
        "print",
      );

      // Ctrl+Space shortcut also triggers manual completion
      key(view, "Escape");
      expect(completionStatus(view.state)).toBeNull();
      key(view, " ", { ctrlKey: true });
      await vi.advanceTimersByTimeAsync(100);
      expect(completionStatus(view.state)).toBe("active");
    } finally {
      destroy();
      vi.useRealTimers();
    }
  });

  it("keeps suggestions identifier-only without snippets or arguments", async () => {
    vi.useFakeTimers();
    const { view, destroy } = createTestView("def my_helper():\n    pass\n");
    try {
      const end = view.state.doc.length;
      view.dispatch({ selection: EditorSelection.cursor(end) });

      // Keyword 'def' must be a plain identifier (no multiline snippet)
      typeText(view, "de");
      await vi.advanceTimersByTimeAsync(450);
      const defItems = currentCompletions(view.state);
      const defIdx = defItems.findIndex((c) => c.label === "def");
      expect(defIdx).toBeGreaterThanOrEqual(0);
      const defItem = defItems[defIdx];
      expect(defItem.apply).toBeUndefined();
      expect(defItem.detail).toBeUndefined();
      expect(defItems.some((c) => c.label === "main")).toBe(false);

      // Navigate to 'def' and accept with Tab: inserts only 'def'
      for (let i = 0; i < defIdx; i++) key(view, "ArrowDown");
      key(view, "Tab");
      expect(view.state.doc.sliceString(end)).toBe("def");

      // Local symbol suggestion (on a fresh statement line)
      view.dispatch({
        changes: { from: end, to: view.state.doc.length, insert: "" },
        selection: EditorSelection.cursor(end),
      });
      typeText(view, "my_");
      await vi.advanceTimersByTimeAsync(450);
      const localItems = currentCompletions(view.state);
      const helperIdx = localItems.findIndex((c) => c.label === "my_helper");
      expect(helperIdx).toBeGreaterThanOrEqual(0);
      for (let i = 0; i < helperIdx; i++) key(view, "ArrowDown");
      key(view, "Tab");
      expect(view.state.doc.sliceString(end)).toBe("my_helper");

      // Built-in function inserts identifier only without parens or arguments
      typeText(view, "\npri");
      await vi.advanceTimersByTimeAsync(450);
      const builtinItems = currentCompletions(view.state);
      const printIdx = builtinItems.findIndex((c) => c.label === "print");
      expect(printIdx).toBeGreaterThanOrEqual(0);
      for (let i = 0; i < printIdx; i++) key(view, "ArrowDown");
      key(view, "Tab");
      expect(view.state.doc.sliceString(end)).toBe("my_helper\nprint");
    } finally {
      destroy();
      vi.useRealTimers();
    }
  });

  it("never accepts completions on Enter, Space, or punctuation; Escape dismisses", async () => {
    vi.useFakeTimers();
    const { view, destroy } = createTestView("");
    try {
      // Enter must always insert a newline
      typeText(view, "pri");
      await vi.advanceTimersByTimeAsync(450);
      expect(completionStatus(view.state)).toBe("active");
      key(view, "Enter");
      expect(view.state.doc.toString()).toBe("pri\n");
      expect(completionStatus(view.state)).toBeNull();

      // Space must always insert a space
      typeText(view, "pri");
      await vi.advanceTimersByTimeAsync(450);
      expect(completionStatus(view.state)).toBe("active");
      typeText(view, " ");
      expect(view.state.doc.toString()).toBe("pri\npri ");
      expect(completionStatus(view.state)).not.toBe("active");
      await vi.advanceTimersByTimeAsync(400);
      expect(completionStatus(view.state)).toBeNull();

      // Punctuation (e.g. '(') must not accept completion; pairs still auto-close
      typeText(view, "pri");
      await vi.advanceTimersByTimeAsync(450);
      expect(completionStatus(view.state)).toBe("active");
      typeText(view, "(");
      expect(view.state.doc.toString()).toBe("pri\npri pri()");
      expect(completionStatus(view.state)).not.toBe("active");
      await vi.advanceTimersByTimeAsync(400);
      expect(completionStatus(view.state)).toBeNull();

      // Escape dismisses popup without inserting or accepting
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: "" },
        selection: EditorSelection.cursor(0),
      });
      typeText(view, "pri");
      await vi.advanceTimersByTimeAsync(450);
      expect(completionStatus(view.state)).toBe("active");
      key(view, "Escape");
      expect(completionStatus(view.state)).toBeNull();
      expect(view.state.doc.toString()).toBe("pri");

      // Additional punctuation ('.', ',', ':', ';') must never accept completion
      for (const ch of [".", ",", ":", ";"]) {
        view.dispatch({
          changes: { from: 0, to: view.state.doc.length, insert: "" },
          selection: EditorSelection.cursor(0),
        });
        typeText(view, "pri");
        await vi.advanceTimersByTimeAsync(450);
        expect(completionStatus(view.state)).toBe("active");
        typeText(view, ch);
        expect(view.state.doc.toString()).toBe(`pri${ch}`);
        expect(completionStatus(view.state)).not.toBe("active");
        await vi.advanceTimersByTimeAsync(400);
        expect(completionStatus(view.state)).toBeNull();
      }
    } finally {
      destroy();
      vi.useRealTimers();
    }
  });

  it("retains normal Tab indentation when no completion popup is active", () => {
    const { view, destroy } = createTestView("x = 1");
    try {
      view.dispatch({ selection: EditorSelection.cursor(5) });
      expect(completionStatus(view.state)).toBeNull();
      const tabEv = key(view, "Tab");
      expect(tabEv.defaultPrevented).toBe(true);
      expect(view.state.doc.toString()).toBe("    x = 1");
      const shiftTabEv = key(view, "Tab", { shiftKey: true });
      expect(shiftTabEv.defaultPrevented).toBe(true);
      expect(view.state.doc.toString()).toBe("x = 1");
    } finally {
      destroy();
    }
  });

  it("indents and outdents empty lines, multiline selections, nested blocks and respects tab prefs", () => {
    // Empty line
    const empty = createTestView("");
    try {
      const ev = key(empty.view, "Tab");
      expect(ev.defaultPrevented).toBe(true);
      expect(empty.view.state.doc.toString()).toBe("    ");
      expect(empty.view.state.selection.main.head).toBe(4);
      key(empty.view, "Tab", { shiftKey: true });
      expect(empty.view.state.doc.toString()).toBe("");
    } finally {
      empty.destroy();
    }

    // Multiline selection
    const multi = createTestView("a = 1\nb = 2\nc = 3");
    try {
      multi.view.dispatch({
        selection: EditorSelection.range(0, multi.view.state.doc.length),
      });
      expect(key(multi.view, "Tab").defaultPrevented).toBe(true);
      expect(multi.view.state.doc.toString()).toBe(
        "    a = 1\n    b = 2\n    c = 3",
      );
      expect(key(multi.view, "Tab", { shiftKey: true }).defaultPrevented).toBe(
        true,
      );
      expect(multi.view.state.doc.toString()).toBe("a = 1\nb = 2\nc = 3");
    } finally {
      multi.destroy();
    }

    // Nested Python block + Enter auto-indent + Tab/Shift+Tab
    const nested = createTestView("def solve():\n    if True:\n        x = 1");
    try {
      nested.view.dispatch({
        selection: EditorSelection.cursor(nested.view.state.doc.length),
      });
      key(nested.view, "Enter");
      expect(nested.view.state.doc.toString()).toBe(
        "def solve():\n    if True:\n        x = 1\n        ",
      );
      key(nested.view, "Tab");
      expect(nested.view.state.doc.toString()).toBe(
        "def solve():\n    if True:\n        x = 1\n            ",
      );
      key(nested.view, "Tab", { shiftKey: true });
      expect(nested.view.state.doc.toString()).toBe(
        "def solve():\n    if True:\n        x = 1\n        ",
      );
    } finally {
      nested.destroy();
    }

    // Configurable spaces (2) and literal tabs
    const twoSpaces = createTestView("x = 1", "Python", {
      insertSpaces: true,
      tabs: 2,
    });
    try {
      key(twoSpaces.view, "Tab");
      expect(twoSpaces.view.state.doc.toString()).toBe("  x = 1");
    } finally {
      twoSpaces.destroy();
    }

    const literalTabs = createTestView("x = 1", "Python", {
      insertSpaces: false,
      tabs: 4,
    });
    try {
      key(literalTabs.view, "Tab");
      expect(literalTabs.view.state.doc.toString()).toBe("\tx = 1");
      key(literalTabs.view, "Tab", { shiftKey: true });
      expect(literalTabs.view.state.doc.toString()).toBe("x = 1");
    } finally {
      literalTabs.destroy();
    }
  });

  it("supports Escape-then-Tab to leave editor without arming it when dismissing popup", async () => {
    vi.useFakeTimers();
    const { view, destroy } = createTestView("pri");
    try {
      // Dismissing an active popup with Escape must NOT arm tabFocusMode.
      view.dispatch({ selection: EditorSelection.cursor(3) });
      startCompletion(view);
      await vi.advanceTimersByTimeAsync(150);
      expect(completionStatus(view.state)).toBe("active");
      key(view, "Escape");
      expect(completionStatus(view.state)).toBeNull();
      const indentAfterClose = key(view, "Tab");
      expect(indentAfterClose.defaultPrevented).toBe(true);
      expect(view.state.doc.toString()).toBe("    pri");

      // Pressing Escape with no popup/search/selection arms tabFocusMode for 2s.
      key(view, "Escape");
      const focusTab = key(view, "Tab");
      expect(focusTab.defaultPrevented).toBe(false);
      expect(view.state.doc.toString()).toBe("    pri");

      // After the 2s window expires, Tab indents again.
      await vi.advanceTimersByTimeAsync(2100);
      const indentAgain = key(view, "Tab");
      expect(indentAgain.defaultPrevented).toBe(true);
      expect(view.state.doc.toString()).toBe("        pri");
    } finally {
      destroy();
      vi.useRealTimers();
    }
  });

  it("wires indentWithTab and Escape-then-Tab inside the mounted Editor component", () => {
    ensureRangeRects();
    const prevAct = (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean })
      .IS_REACT_ACT_ENVIRONMENT;
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;

    const container = document.createElement("div");
    const outsideBtn = document.createElement("button");
    outsideBtn.textContent = "Outside";
    document.body.append(container, outsideBtn);

    const root = createRoot(container);
    const selectAll = { current: () => {} };
    let latestDoc = "a = 1\nb = 2";

    try {
      act(() => {
        root.render(
          <Editor
            selectAll={selectAll}
            info={{ file: "test.py", language: "Python" }}
            prefs={defaults}
            value={latestDoc}
            change={(text) => {
              latestDoc = text;
            }}
          />,
        );
      });

      const content = container.querySelector<HTMLElement>(".cm-content")!;
      expect(content).toBeTruthy();
      content.focus();

      // Tab inserts 4 spaces inside the real Editor component.
      const tabEv = new KeyboardEvent("keydown", {
        key: "Tab",
        code: "Tab",
        keyCode: 9,
        bubbles: true,
        cancelable: true,
      });
      act(() => {
        content.dispatchEvent(tabEv);
      });
      expect(tabEv.defaultPrevented).toBe(true);
      expect(latestDoc).toBe("    a = 1\nb = 2");

      // Shift+Tab removes 4 spaces.
      const shiftTabEv = new KeyboardEvent("keydown", {
        key: "Tab",
        code: "Tab",
        keyCode: 9,
        shiftKey: true,
        bubbles: true,
        cancelable: true,
      });
      act(() => {
        content.dispatchEvent(shiftTabEv);
      });
      expect(shiftTabEv.defaultPrevented).toBe(true);
      expect(latestDoc).toBe("a = 1\nb = 2");

      // Escape then Tab allows leaving the editor.
      act(() => {
        content.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "Escape",
            code: "Escape",
            keyCode: 27,
            bubbles: true,
            cancelable: true,
          }),
        );
      });
      const leaveEv = new KeyboardEvent("keydown", {
        key: "Tab",
        code: "Tab",
        keyCode: 9,
        bubbles: true,
        cancelable: true,
      });
      act(() => {
        content.dispatchEvent(leaveEv);
      });
      expect(leaveEv.defaultPrevented).toBe(false);

      // Outside the editor, Tab is untouched.
      outsideBtn.focus();
      const outsideTab = new KeyboardEvent("keydown", {
        key: "Tab",
        code: "Tab",
        keyCode: 9,
        bubbles: true,
        cancelable: true,
      });
      outsideBtn.dispatchEvent(outsideTab);
      expect(outsideTab.defaultPrevented).toBe(false);
    } finally {
      act(() => root.unmount());
      container.remove();
      outsideBtn.remove();
      (
        globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
      ).IS_REACT_ACT_ENVIRONMENT = prevAct;
    }
  });

  it("supports Ctrl+Z, Ctrl+Shift+Z and Ctrl+Y undo/redo across English and Cyrillic layouts", () => {
    ensureRangeRects();
    const prevAct = (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean })
      .IS_REACT_ACT_ENVIRONMENT;
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;

    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const selectAll = { current: () => {} };
    let latestDoc = "x = 1";

    try {
      act(() => {
        root.render(
          <Editor
            selectAll={selectAll}
            info={{ file: "undo.py", language: "Python" }}
            prefs={defaults}
            value={latestDoc}
            change={(text) => {
              latestDoc = text;
            }}
          />,
        );
      });

      const content = container.querySelector<HTMLElement>(".cm-content")!;
      content.focus();

      // Make two edits separated by Tab indentation.
      act(() => {
        content.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "Tab",
            code: "Tab",
            keyCode: 9,
            bubbles: true,
            cancelable: true,
          }),
        );
      });
      expect(latestDoc).toBe("    x = 1");

      // Undo via standard English Ctrl+Z
      const undoEn = new KeyboardEvent("keydown", {
        key: "z",
        code: "KeyZ",
        keyCode: 90,
        ctrlKey: true,
        bubbles: true,
        cancelable: true,
      });
      act(() => {
        content.dispatchEvent(undoEn);
      });
      expect(undoEn.defaultPrevented).toBe(true);
      expect(latestDoc).toBe("x = 1");

      // Redo via Ctrl+Shift+Z (Cyrillic layout with keyCode 0 fallback)
      const redoRu = new KeyboardEvent("keydown", {
        key: "Я",
        code: "KeyZ",
        keyCode: 0,
        ctrlKey: true,
        shiftKey: true,
        bubbles: true,
        cancelable: true,
      });
      act(() => {
        content.dispatchEvent(redoRu);
      });
      expect(redoRu.defaultPrevented).toBe(true);
      expect(latestDoc).toBe("    x = 1");

      // Undo via Cyrillic layout Ctrl+Z (keyCode 0 fallback)
      const undoRu = new KeyboardEvent("keydown", {
        key: "я",
        code: "KeyZ",
        keyCode: 0,
        ctrlKey: true,
        bubbles: true,
        cancelable: true,
      });
      act(() => {
        content.dispatchEvent(undoRu);
      });
      expect(undoRu.defaultPrevented).toBe(true);
      expect(latestDoc).toBe("x = 1");

      // Redo via Ctrl+Y (Cyrillic layout with keyCode 0 fallback)
      const redoY = new KeyboardEvent("keydown", {
        key: "н",
        code: "KeyY",
        keyCode: 0,
        ctrlKey: true,
        bubbles: true,
        cancelable: true,
      });
      act(() => {
        content.dispatchEvent(redoY);
      });
      expect(redoY.defaultPrevented).toBe(true);
      expect(latestDoc).toBe("    x = 1");
    } finally {
      act(() => root.unmount());
      container.remove();
      (
        globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
      ).IS_REACT_ACT_ENVIRONMENT = prevAct;
    }
  });

  it("does not open suggestions inside Python comments or ordinary strings", async () => {
    vi.useFakeTimers();
    const { view, destroy } = createTestView('# pr\ns = "pr"\n');
    try {
      // Inside comment
      view.dispatch({ selection: EditorSelection.cursor(4) });
      startCompletion(view);
      await vi.advanceTimersByTimeAsync(150);
      expect(completionStatus(view.state)).toBeNull();

      // Inside ordinary string
      view.dispatch({ selection: EditorSelection.cursor(12) });
      startCompletion(view);
      await vi.advanceTimersByTimeAsync(150);
      expect(completionStatus(view.state)).toBeNull();
    } finally {
      destroy();
      vi.useRealTimers();
    }
  });

  it("supports automatic pair completion exclusively for (), [], {}, '' and \"\"", () => {
    const { view, destroy } = createTestView("");
    try {
      const pairs: [string, string][] = [
        ["(", "()"],
        ["[", "[]"],
        ["{", "{}"],
        ["'", "''"],
        ['"', '""'],
      ];
      for (const [open, expected] of pairs) {
        view.dispatch({
          changes: { from: 0, to: view.state.doc.length, insert: "" },
          selection: EditorSelection.cursor(0),
        });
        typeText(view, open);
        expect(view.state.doc.toString()).toBe(expected);
        expect(view.state.selection.main.head).toBe(1);
      }

      // Backticks do not auto-close
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: "" },
        selection: EditorSelection.cursor(0),
      });
      typeText(view, "`");
      expect(view.state.doc.toString()).toBe("`");
    } finally {
      destroy();
    }
  });
});

describe("workspace editor tools", () => {
  it.each([1999, 2000, 2001, 20001])(
    "never partially replaces %i matches",
    (count) => {
      ensureRangeRects();
      const doc = "x".repeat(count);
      const view = new EditorView({
        doc,
        extensions: [history(), searchExtension((s) => s)],
      });
      try {
        view.dispatch({
          effects: setSearchState.of({
            open: true,
            showReplace: true,
            query: "x",
            replacement: "y",
          }),
        });
        const button = view.dom.querySelectorAll<HTMLButtonElement>(
          ".cm-search-row button",
        );
        const replace = Array.from(button).find(
          (b) => b.textContent === "Replace all",
        )!;
        expect(replace.disabled).toBe(count > 20000);
        replace.click();
        expect(view.state.doc.toString()).toBe(
          count > 20000 ? doc : "y".repeat(count),
        );
        if (count <= 20000) {
          expect(undo(view)).toBe(true);
          expect(view.state.doc.toString()).toBe(doc);
        }
      } finally {
        view.destroy();
      }
    },
  );
  it("uses configured indentation and restores the draft with one undo", () => {
    const { view, destroy } = createTestView("  ", "Python", { tabs: 2 });
    try {
      view.dispatch({ selection: { anchor: 2 } });
      insertTemplate(
        view,
        builtinSnippets.find((s) => s.id === "py-tloop")!,
      );
      expect(view.state.doc.toString()).toBe(
        "  t = int(input())\n  for _ in range(t):\n    ",
      );
      expect(undo(view)).toBe(true);
      expect(view.state.doc.toString()).toBe("  ");
    } finally {
      destroy();
    }
  });
  it("opens Go to line on a Cyrillic layout and ignores invalid traceback positions", async () => {
    ensureRangeRects();
    const view = new EditorView({
      doc: "a\nb\nc",
      extensions: editorNavigation(),
      parent: document.body,
    });
    try {
      view.contentDOM.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "п",
          code: "KeyG",
          ctrlKey: true,
          cancelable: true,
          bubbles: true,
        }),
      );
      const field = view.dom.querySelector<HTMLInputElement>(
        ".cm-goto-line input",
      )!;
      field.value = "2";
      field.form!.dispatchEvent(new Event("submit", { cancelable: true }));
      await vi.waitFor(() => expect(view.state.selection.main.head).toBe(2));
      jumpToLine(view, 3);
      jumpToLine(view, 4);
      expect(view.state.selection.main.head).toBe(4);
    } finally {
      view.destroy();
    }
  });
  it("only links bounded Python frames in the virtual draft", () => {
    const html = renderToStaticMarkup(
      <Traceback
        text={
          '  File "/tmp/main.py", line 2, in <module>\n  File "/tmp/main.py", line 99\n  File "/other/main.py", line 1\n  File "main.py", line 1\x1b'
        }
        draft={"one\ntwo"}
        jump={() => {}}
      />,
    );
    expect(html.match(/<button/g)).toHaveLength(1);
    expect(html).toContain("&lt;module&gt;");
  });
  it("drops Python syntax warnings when switching to Kotlin", async () => {
    ensureRangeRects();
    const lang = new Compartment();
    const view = new EditorView({
      doc: "if True print(1)",
      extensions: [
        lang.of([
          createLanguageExtension("Python"),
          pythonHints("Check syntax"),
        ]),
      ],
    });
    try {
      expect(syntaxIssues(view.state, "Check syntax").length).toBeGreaterThan(
        0,
      );
      forceLinting(view);
      await vi.waitFor(() =>
        expect(diagnosticCount(view.state)).toBeGreaterThan(0),
      );
      view.dispatch({
        effects: lang.reconfigure(createLanguageExtension("Kotlin")),
      });
      expect(diagnosticCount(view.state)).toBe(0);
    } finally {
      view.destroy();
    }
  });
});
