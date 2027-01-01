import { useInterfaceText } from "./i18n";
import { useEffect, useRef, useState } from "react";
import { Compartment, EditorState, Prec } from "@codemirror/state";
import {
  drawSelection,
  dropCursor,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers as lineNumbersExt,
} from "@codemirror/view";
import {
  copyLineDown,
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
  insertNewline,
  redo,
  undo,
} from "@codemirror/commands";
import {
  bracketMatching,
  codeFolding,
  foldGutter,
  foldKeymap,
  indentOnInput,
  indentUnit,
} from "@codemirror/language";
import { closeBracketsKeymap } from "@codemirror/autocomplete";
import {
  closeBracketsExtension,
  createAutocompletionExtension,
  createLanguageExtension,
  createThemeExtension,
  indentGuidesExtension,
  rainbowBracketsExtension,
} from "./editor-extensions";
import { openSearch, searchExtension } from "./editor-search";
import { events, type FileInfo, type Preferences } from "./integrations";

import {
  cursorInfo,
  editorNavigation,
  EditorTools,
  jumpToLine,
  pythonHints,
} from "./editor-tools";

export default function Editor({
  goTo,
  selectAll,
  openFind,
  info,
  prefs,
  value,
  change,
}: {
  goTo?: React.RefObject<(line: number, draft: string) => void>;
  selectAll: React.RefObject<() => void>;
  openFind?: React.RefObject<() => void>;
  info: FileInfo;
  prefs: Preferences;
  value: string;
  change: (text: string) => void;
}) {
  const tr = useInterfaceText();
  const [cursor, setCursor] = useState({ line: 1, column: 1, issues: 0 });
  const host = useRef<HTMLDivElement>(null);
  const current = useRef({
    change,
    value,
    file: info.file,
    language: info.language,
    tr,
  });
  useEffect(() => {
    current.current = {
      change,
      value,
      file: info.file,
      language: info.language,
      tr,
    };
  }, [change, value, info.file, info.language, tr]);

  const {
    font,
    size,
    tabs,
    wrap,
    map,
    syntax,
    lineHeight,
    lineNumbers,
    indentGuides,
    activeLine,
    rainbowBrackets,
    autoCloseBrackets,
    autoCloseQuotes,
    bracketMatching: matchBrackets,
    autoIndent,
    insertSpaces,
    codeFolding: folding,
    autocompletion: enableCompletion,
    activateOnTyping,
    interfaceScale,
  } = prefs;
  const { file, language } = info;

  const compartments = useRef({
    language: new Compartment(),
    theme: new Compartment(),
    appearance: new Compartment(),
    editing: new Compartment(),
    intelligence: new Compartment(),
    keymap: new Compartment(),
    aria: new Compartment(),
  });
  const instance = useRef<EditorView | null>(null);

  // Recreate the EditorView only when switching buffers (file).
  // All editor settings reconfigure via Compartments to preserve undo history.
  useEffect(() => {
    const c = compartments.current;
    const trFn = (key: string) => current.current.tr(key);
    const view = new EditorView({
      parent: host.current!,
      doc: current.current.value,
      extensions: [
        history(),
        editorNavigation(),
        drawSelection(),
        dropCursor(),
        EditorState.allowMultipleSelections.of(true),
        searchExtension(trFn),
        c.language.of([]),
        c.theme.of([]),
        c.appearance.of([]),
        c.editing.of([]),
        c.intelligence.of([]),
        c.keymap.of([]),
        c.aria.of(
          EditorView.contentAttributes.of({
            "aria-label": trFn("Source draft"),
            spellcheck: "false",
          }),
        ),
        EditorView.updateListener.of((u) => {
          const next = cursorInfo(u.state);
          const prev = cursorInfo(u.startState);
          if (
            next.line !== prev.line ||
            next.column !== prev.column ||
            next.issues !== prev.issues
          )
            setCursor(next);
          if (u.docChanged) current.current.change(u.state.doc.toString());
          else if (u.selectionSet && u.view.hasFocus)
            events.emit("activity", {
              file: current.current.file,
              language: current.current.language,
            });
        }),
      ],
    });
    instance.current = view;
    setCursor(cursorInfo(view.state));
    if (goTo)
      goTo.current = (line, draft) => {
        if (view.state.doc.toString() === draft) jumpToLine(view, line);
      };
    selectAll.current = () => {
      view.focus();
      view.dispatch({ selection: { anchor: 0, head: view.state.doc.length } });
    };
    if (openFind) {
      openFind.current = () => {
        openSearch(view, false);
      };
    }
    events.emit("opened", { file, language: current.current.language });
    return () => {
      selectAll.current = () => {};
      if (openFind) openFind.current = () => {};
      if (goTo) goTo.current = () => {};
      instance.current = null;
      view.destroy();
    };
  }, [file, selectAll, openFind, goTo]);

  useEffect(() => {
    instance.current?.dispatch({
      effects: compartments.current.language.reconfigure([
        createLanguageExtension(language),
        language === "Python" ? pythonHints(tr("Possible syntax error")) : [],
      ]),
    });
  }, [file, language, tr]);

  useEffect(() => {
    instance.current?.dispatch({
      effects: compartments.current.theme.reconfigure(
        createThemeExtension(syntax, lineHeight),
      ),
    });
  }, [file, syntax, lineHeight]);

  useEffect(() => {
    instance.current?.dispatch({
      effects: compartments.current.appearance.reconfigure([
        lineNumbers ? lineNumbersExt() : [],
        activeLine ? [highlightActiveLine(), highlightActiveLineGutter()] : [],
        wrap ? EditorView.lineWrapping : [],
        indentGuides ? indentGuidesExtension() : [],
        rainbowBrackets ? rainbowBracketsExtension() : [],
      ]),
    });
  }, [file, lineNumbers, activeLine, wrap, indentGuides, rainbowBrackets]);

  useEffect(() => {
    instance.current?.dispatch({
      effects: compartments.current.editing.reconfigure([
        EditorState.tabSize.of(tabs),
        indentUnit.of(insertSpaces ? " ".repeat(tabs) : "\t"),
        autoIndent ? indentOnInput() : [],
        matchBrackets ? bracketMatching() : [],
        closeBracketsExtension(language, autoCloseBrackets, autoCloseQuotes),
        folding
          ? [
              codeFolding(),
              foldGutter({
                openText: "▾",
                closedText: "▸",
              }),
            ]
          : [],
      ]),
    });
  }, [
    file,
    language,
    tabs,
    insertSpaces,
    autoIndent,
    matchBrackets,
    autoCloseBrackets,
    autoCloseQuotes,
    folding,
  ]);

  useEffect(() => {
    instance.current?.dispatch({
      effects: compartments.current.intelligence.reconfigure(
        createAutocompletionExtension(enableCompletion, activateOnTyping),
      ),
    });
  }, [file, enableCompletion, activateOnTyping]);

  useEffect(() => {
    const enterOverride = autoIndent
      ? []
      : Prec.high(keymap.of([{ key: "Enter", run: insertNewline }]));
    const extraKeys = [
      ...(autoCloseBrackets || autoCloseQuotes ? closeBracketsKeymap : []),
      ...(folding ? foldKeymap : []),
      { key: "Mod-Shift-d", run: copyLineDown },
    ];
    const historyFallback = Prec.low(
      EditorView.domEventHandlers({
        keydown(event, view) {
          if (
            event.defaultPrevented ||
            event.isComposing ||
            !event.ctrlKey ||
            event.altKey ||
            event.metaKey
          )
            return false;
          if (event.code === "KeyZ") {
            const cmd = event.shiftKey ? redo : undo;
            const handled = cmd(view);
            event.preventDefault();
            return handled;
          }
          if (event.code === "KeyY" && !event.shiftKey) {
            const handled = redo(view);
            event.preventDefault();
            return handled;
          }
          return false;
        },
      }),
    );
    instance.current?.dispatch({
      effects: compartments.current.keymap.reconfigure([
        enterOverride,
        keymap.of([
          ...extraKeys,
          indentWithTab,
          ...defaultKeymap,
          ...historyKeymap,
        ]),
        historyFallback,
      ]),
    });
  }, [file, autoIndent, autoCloseBrackets, autoCloseQuotes, folding]);

  useEffect(() => {
    instance.current?.dispatch({
      effects: compartments.current.aria.reconfigure([
        EditorState.phrases.of({
          "Go to line": tr("Go to line"),
          go: tr("Jump"),
          close: tr("Close"),
          Diagnostics: tr("Syntax hints"),
          "No diagnostics": tr("No syntax hints"),
        }),
        EditorView.contentAttributes.of({
          "aria-label": tr("Source draft"),
          spellcheck: "false",
        }),
      ]),
    });
  }, [file, tr]);

  useEffect(() => {
    instance.current?.requestMeasure();
  }, [size, font, lineHeight, tabs, interfaceScale]);

  return (
    <>
      <div
        className="source"
        style={
          {
            "--draft-size": size + "px",
            fontFamily: font,
          } as React.CSSProperties
        }
        data-theme={
          syntax === "Light" ? "light" : syntax === "Dark" ? "dark" : undefined
        }
      >
        <div className="code" ref={host} />
        {map && (
          <svg
            className="minimap"
            aria-hidden
            preserveAspectRatio="none"
            viewBox={"0 0 64 " + Math.max(100, value.split("\n").length)}
            onPointerDown={(e) => {
              const view = instance.current;
              if (!view) return;
              const box = e.currentTarget.getBoundingClientRect();
              const line = Math.min(
                view.state.doc.lines,
                1 +
                  Math.floor(
                    ((e.clientY - box.top) / box.height) *
                      Math.max(100, view.state.doc.lines),
                  ),
              );
              view.dispatch({
                effects: EditorView.scrollIntoView(
                  view.state.doc.line(line).from,
                  { y: "center" },
                ),
              });
            }}
          >
            <path
              stroke="currentColor"
              strokeWidth=".65"
              d={value
                .split("\n")
                .map((line, i) =>
                  line.trim()
                    ? "M" +
                      Math.min(62, line.search(/\S/)) +
                      " " +
                      (i + 0.5) +
                      "H" +
                      Math.min(64, line.length)
                    : "",
                )
                .join("")}
            />
          </svg>
        )}
      </div>
      <EditorTools key={file} {...{ instance, language, prefs, cursor }} />
    </>
  );
}
