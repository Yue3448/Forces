// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Compartment, EditorSelection, EditorState } from "@codemirror/state";
import { history, undoDepth } from "@codemirror/commands";
import { insertBracket } from "@codemirror/autocomplete";
import { InterfaceLocaleContext } from "./i18n";
import {
  activeSnippets,
  builtinSnippets,
  clampLineHeight,
  normalizeSnippetIndent,
  restoreEditorPrefs,
  sanitizeSnippets,
} from "./editor-config";
import {
  closeBracketsExtension,
  collectRainbowBrackets,
  createLanguageExtension,
  createThemeExtension,
  shouldSkipAutoClose,
} from "./editor-extensions";
import { findMatches } from "./editor-search";
import { SnippetManager } from "./editor-snippets";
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
      createLanguageExtension(language, true, [], [], true, 4),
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
    expect(builtinSnippets.map((s) => s.prefix)).toEqual([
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

  it("supports native wrapping, independent toggles and Kotlin backticks", () => {
    const wrapped = makeState("abc", "Python", 0, 3);
    const tr = insertBracket(wrapped, "(");
    expect(tr?.state.doc.toString()).toBe("(abc)");

    const quotesOnly = EditorState.create({
      doc: "",
      extensions: [
        createLanguageExtension("Python", false, [], [], true, 4),
        closeBracketsExtension("Python", false, true),
      ],
    });
    expect(insertBracket(quotesOnly, "(")).toBeNull();
    expect(insertBracket(quotesOnly, '"')?.state.doc.toString()).toBe('""');

    const bracketsOnly = EditorState.create({
      doc: "",
      extensions: [
        createLanguageExtension("Python", false, [], [], true, 4),
        closeBracketsExtension("Python", true, false),
      ],
    });
    expect(insertBracket(bracketsOnly, "[")?.state.doc.toString()).toBe("[]");
    expect(insertBracket(bracketsOnly, "'")).toBeNull();

    const kotlinBacktick = makeState("", "Kotlin", 0);
    expect(insertBracket(kotlinBacktick, "`")?.state.doc.toString()).toBe("``");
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
