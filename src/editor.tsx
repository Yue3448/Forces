import { useInterfaceText } from "./i18n";
import { useEffect, useRef } from "react";
import { EditorState, Compartment } from "@codemirror/state";
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
} from "@codemirror/view";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import {
  HighlightStyle,
  syntaxHighlighting,
  StreamLanguage,
  indentUnit,
} from "@codemirror/language";
import { python } from "@codemirror/lang-python";
import { kotlin } from "@codemirror/legacy-modes/mode/clike";
import { tags } from "@lezer/highlight";
import { events, type FileInfo, type Preferences } from "./integrations";

const colors = HighlightStyle.define([
  {
    tag: [tags.keyword, tags.modifier, tags.controlKeyword],
    color: "var(--accent)",
  },
  { tag: [tags.string, tags.regexp], color: "var(--green)" },
  { tag: [tags.number, tags.bool, tags.atom], color: "var(--gold)" },
  { tag: tags.comment, color: "var(--muted)", fontStyle: "italic" },
  {
    tag: [tags.typeName, tags.function(tags.variableName)],
    color: "var(--blue)",
  },
]);
export default function Editor({
  selectAll,
  info,
  prefs,
  value,
  change,
}: {
  selectAll: React.RefObject<() => void>;
  info: FileInfo;
  prefs: Preferences;
  value: string;
  change: (text: string) => void;
}) {
  const tr = useInterfaceText();
  const host = useRef<HTMLDivElement>(null);
  const current = useRef({ change, value });
  useEffect(() => {
    current.current = { change, value };
  }, [change, value]);
  const { file, language } = info;
  const { tabs, wrap, syntax, map, size, font } = prefs;
  const wrapping = useRef(new Compartment());
  const instance = useRef<EditorView | null>(null);
  useEffect(() => {
    const view = new EditorView({
      parent: host.current!,
      doc: current.current.value,
      extensions: [
        language === "Python" ? python() : StreamLanguage.define(kotlin),
        lineNumbers(),
        highlightActiveLine(),
        history(),
        keymap.of([...defaultKeymap, ...historyKeymap]),
        EditorState.tabSize.of(tabs),
        indentUnit.of(" ".repeat(tabs)),
        EditorView.contentAttributes.of({
          "aria-label": tr("Source draft"),
          spellcheck: "false",
        }),
        syntax === "Plain" ? [] : syntaxHighlighting(colors),
        EditorView.theme({
          "&": { fontSize: "var(--draft-size)" },
          ".cm-scroller": { fontFamily: "inherit", lineHeight: "1.6" },
          ".cm-tooltip, .cm-panel": { fontSize: "inherit" },
        }),
        wrapping.current.of([]),
        EditorView.updateListener.of((u) => {
          if (u.docChanged) current.current.change(u.state.doc.toString());
          else if (u.selectionSet && u.view.hasFocus)
            events.emit("activity", { file, language });
        }),
      ],
    });
    instance.current = view;
    selectAll.current = () => {
      view.focus();
      view.dispatch({ selection: { anchor: 0, head: view.state.doc.length } });
    };
    events.emit("opened", { file, language });
    return () => {
      selectAll.current = () => {};
      instance.current = null;
      view.destroy();
    };
  }, [file, language, tabs, syntax, selectAll, tr]);
  useEffect(() => {
    instance.current?.dispatch({
      effects: wrapping.current.reconfigure(
        wrap ? EditorView.lineWrapping : [],
      ),
    });
  }, [wrap, file, language, tabs, syntax, tr]);

  useEffect(() => {
    instance.current?.requestMeasure();
  }, [size, font, prefs.interfaceScale]);

  return (
    <div
      className="source"
      style={
        { "--draft-size": size + "px", fontFamily: font } as React.CSSProperties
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
  );
}
