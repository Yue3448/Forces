import {
  EditorSelection,
  Prec,
  RangeSetBuilder,
  StateEffect,
  StateField,
  type Extension,
} from "@codemirror/state";
import {
  Decoration,
  EditorView,
  keymap,
  showPanel,
  type DecorationSet,
  type Panel,
} from "@codemirror/view";

export interface SearchState {
  open: boolean;
  showReplace: boolean;
  query: string;
  replacement: string;
  caseSensitive: boolean;
  regex: boolean;
}

const initialSearchState: SearchState = {
  open: false,
  showReplace: false,
  query: "",
  replacement: "",
  caseSensitive: false,
  regex: false,
};

export const setSearchState = StateEffect.define<Partial<SearchState>>();

const searchMatchMark = Decoration.mark({ class: "cm-search-match" });
const searchSelectedMark = Decoration.mark({
  class: "cm-search-match-selected",
});

export interface SearchMatch {
  from: number;
  to: number;
}

const highlightLimit = 2000;
const editLimit = 20000;
function exceedsLimit(count: number, replacement: string) {
  return count > editLimit || count * replacement.length > 2_000_000;
}

export function findMatches(
  docText: string,
  query: string,
  caseSensitive: boolean,
  regex: boolean,
  limit = highlightLimit,
): { overflow?: boolean; matches: SearchMatch[]; error?: string } {
  if (!query) return { matches: [] };
  const matches: SearchMatch[] = [];
  const flags = caseSensitive ? "g" : "gi";
  try {
    const escaped = regex
      ? query
      : query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(escaped, flags);
    let m: RegExpExecArray | null;
    while ((m = re.exec(docText)) !== null) {
      if (m[0].length === 0) {
        re.lastIndex++;
        continue;
      }
      if (matches.length === limit) return { matches, overflow: true };
      matches.push({ from: m.index, to: m.index + m[0].length });
    }
    return { matches };
  } catch (err) {
    return {
      matches: [],
      error: err instanceof Error ? err.message : "Invalid regex",
    };
  }
}

export const searchStateField = StateField.define<SearchState>({
  create: () => initialSearchState,
  update(value, tr) {
    for (const e of tr.effects) {
      if (e.is(setSearchState)) return { ...value, ...e.value };
    }
    return value;
  },
});

const searchDecorationsField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(decorations, tr) {
    const state = tr.state.field(searchStateField);
    if (!state.open || !state.query) return Decoration.none;
    if (
      !tr.docChanged &&
      !tr.selection &&
      !tr.effects.some((e) => e.is(setSearchState))
    )
      return decorations;
    const { matches } = findMatches(
      tr.state.doc.toString(),
      state.query,
      state.caseSensitive,
      state.regex,
    );
    const sel = tr.state.selection.main;
    const builder = new RangeSetBuilder<Decoration>();
    for (const m of matches) {
      const selected = m.from === sel.from && m.to === sel.to;
      builder.add(
        m.from,
        m.to,
        selected ? searchSelectedMark : searchMatchMark,
      );
    }
    return builder.finish();
  },
  provide: (f) => EditorView.decorations.from(f),
});

function moveMatch(view: EditorView, dir: 1 | -1): boolean {
  const s = view.state.field(searchStateField);
  if (!s.query) return false;
  const { matches } = findMatches(
    view.state.doc.toString(),
    s.query,
    s.caseSensitive,
    s.regex,
    editLimit,
  );
  if (!matches.length) return false;
  const sel = view.state.selection.main;
  let target: SearchMatch;
  if (dir === 1) {
    target =
      matches.find((m) => m.from > sel.from) ??
      matches.find((m) => m.from >= sel.to) ??
      matches[0];
  } else {
    target =
      [...matches].reverse().find((m) => m.from < sel.from) ??
      matches[matches.length - 1];
  }
  view.dispatch({
    selection: EditorSelection.range(target.from, target.to),
    effects: EditorView.scrollIntoView(target.from, { y: "center" }),
  });
  return true;
}

function replaceCurrent(view: EditorView): boolean {
  const s = view.state.field(searchStateField);
  if (!s.query) return false;
  const { matches } = findMatches(
    view.state.doc.toString(),
    s.query,
    s.caseSensitive,
    s.regex,
    editLimit,
  );
  if (!matches.length) return false;
  const sel = view.state.selection.main;
  const exact = matches.find((m) => m.from === sel.from && m.to === sel.to);
  if (!exact) return moveMatch(view, 1);
  view.dispatch({
    changes: { from: exact.from, to: exact.to, insert: s.replacement },
    selection: EditorSelection.cursor(exact.from + s.replacement.length),
    userEvent: "input.replace",
  });
  moveMatch(view, 1);
  return true;
}

function replaceAll(view: EditorView): boolean {
  const s = view.state.field(searchStateField);
  if (!s.query) return false;
  const { matches, overflow } = findMatches(
    view.state.doc.toString(),
    s.query,
    s.caseSensitive,
    s.regex,
    editLimit,
  );
  if (
    overflow ||
    exceedsLimit(matches.length, s.replacement) ||
    !matches.length
  )
    return false;
  view.dispatch({
    changes: matches.map((m) => ({
      from: m.from,
      to: m.to,
      insert: s.replacement,
    })),
    userEvent: "input.replace.all",
  });
  return true;
}

export function openSearch(view: EditorView, showReplace = false): boolean {
  const sel = view.state.selection.main;
  const selected =
    !sel.empty && sel.to - sel.from < 200
      ? view.state.sliceDoc(sel.from, sel.to)
      : "";
  const query =
    selected && !selected.includes("\n")
      ? selected
      : view.state.field(searchStateField).query;
  view.dispatch({
    effects: setSearchState.of({ open: true, showReplace, query }),
  });
  requestAnimationFrame(() => {
    const input = view.dom.querySelector<HTMLInputElement>(
      ".cm-search-panel .cm-search-input",
    );
    input?.focus();
    input?.select();
  });
  return true;
}

export function closeSearch(view: EditorView): boolean {
  const s = view.state.field(searchStateField);
  if (!s.open) return false;
  view.dispatch({ effects: setSearchState.of({ open: false }) });
  view.focus();
  return true;
}

function createSearchPanel(
  view: EditorView,
  tr: (key: string) => string,
): Panel {
  const dom = document.createElement("div");
  dom.className = "cm-search-panel";
  dom.setAttribute("role", "search");

  const findRow = document.createElement("div");
  findRow.className = "cm-search-row";

  const queryInput = document.createElement("input");
  queryInput.type = "text";
  queryInput.className = "cm-search-input";
  queryInput.placeholder = tr("Find");
  queryInput.setAttribute("aria-label", tr("Find"));

  const count = document.createElement("span");
  count.className = "cm-search-count";

  const caseBtn = document.createElement("button");
  caseBtn.type = "button";
  caseBtn.textContent = "Aa";
  caseBtn.title = tr("Match case");

  const regexBtn = document.createElement("button");
  regexBtn.type = "button";
  regexBtn.textContent = ".*";
  regexBtn.title = tr("Regular expression");

  const prevBtn = document.createElement("button");
  prevBtn.type = "button";
  prevBtn.textContent = "↑";
  prevBtn.title = tr("Previous match");
  prevBtn.setAttribute("aria-label", tr("Previous match"));

  const nextBtn = document.createElement("button");
  nextBtn.type = "button";
  nextBtn.textContent = "↓";
  nextBtn.title = tr("Next match");
  nextBtn.setAttribute("aria-label", tr("Next match"));

  const toggleRepBtn = document.createElement("button");
  toggleRepBtn.type = "button";
  toggleRepBtn.textContent = "⇄";
  toggleRepBtn.title = tr("Replace");
  toggleRepBtn.setAttribute("aria-label", tr("Replace"));

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.textContent = "×";
  closeBtn.title = tr("Close");
  closeBtn.setAttribute("aria-label", tr("Close"));

  findRow.append(
    queryInput,
    count,
    caseBtn,
    regexBtn,
    prevBtn,
    nextBtn,
    toggleRepBtn,
    closeBtn,
  );

  const replaceRow = document.createElement("div");
  replaceRow.className = "cm-search-row";

  const replaceInput = document.createElement("input");
  replaceInput.type = "text";
  replaceInput.className = "cm-search-input";
  replaceInput.placeholder = tr("Replace with");
  replaceInput.setAttribute("aria-label", tr("Replace with"));

  const repBtn = document.createElement("button");
  repBtn.type = "button";
  repBtn.textContent = tr("Replace");

  const repAllBtn = document.createElement("button");
  repAllBtn.type = "button";
  repAllBtn.textContent = tr("Replace all");

  replaceRow.append(replaceInput, repBtn, repAllBtn);
  dom.append(findRow, replaceRow);

  const sync = () => {
    const s = view.state.field(searchStateField);
    if (queryInput.value !== s.query) queryInput.value = s.query;
    if (replaceInput.value !== s.replacement)
      replaceInput.value = s.replacement;
    caseBtn.setAttribute("aria-pressed", String(s.caseSensitive));
    regexBtn.setAttribute("aria-pressed", String(s.regex));
    toggleRepBtn.setAttribute("aria-pressed", String(s.showReplace));
    replaceRow.hidden = !s.showReplace;
    repAllBtn.disabled = true;
    if (!s.query) {
      count.textContent = "";
      count.classList.remove("cm-search-error");
      return;
    }
    const { matches, error, overflow } = findMatches(
      view.state.doc.toString(),
      s.query,
      s.caseSensitive,
      s.regex,
      editLimit,
    );
    if (error) {
      count.textContent = tr("Invalid regex");
      count.classList.add("cm-search-error");
    } else if (overflow || exceedsLimit(matches.length, s.replacement)) {
      count.textContent = tr("Too many changes. Narrow your search.");
      count.classList.add("cm-search-error");
    } else if (!matches.length) {
      count.textContent = tr("No matches");
      count.classList.remove("cm-search-error");
    } else {
      repAllBtn.disabled = false;
      const sel = view.state.selection.main;
      const idx = matches.findIndex(
        (m) => m.from === sel.from && m.to === sel.to,
      );
      count.textContent =
        idx >= 0 ? `${idx + 1}/${matches.length}` : `${matches.length}`;
      count.classList.remove("cm-search-error");
    }
  };

  queryInput.addEventListener("input", () => {
    view.dispatch({ effects: setSearchState.of({ query: queryInput.value }) });
  });
  queryInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      moveMatch(view, e.shiftKey ? -1 : 1);
    } else if (e.key === "Escape") {
      e.preventDefault();
      closeSearch(view);
    }
  });
  replaceInput.addEventListener("input", () => {
    view.dispatch({
      effects: setSearchState.of({ replacement: replaceInput.value }),
    });
  });
  replaceInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      replaceCurrent(view);
    } else if (e.key === "Escape") {
      e.preventDefault();
      closeSearch(view);
    }
  });
  caseBtn.addEventListener("click", () => {
    const s = view.state.field(searchStateField);
    view.dispatch({
      effects: setSearchState.of({ caseSensitive: !s.caseSensitive }),
    });
  });
  regexBtn.addEventListener("click", () => {
    const s = view.state.field(searchStateField);
    view.dispatch({ effects: setSearchState.of({ regex: !s.regex }) });
  });
  prevBtn.addEventListener("click", () => moveMatch(view, -1));
  nextBtn.addEventListener("click", () => moveMatch(view, 1));
  toggleRepBtn.addEventListener("click", () => {
    const s = view.state.field(searchStateField);
    view.dispatch({
      effects: setSearchState.of({ showReplace: !s.showReplace }),
    });
  });
  closeBtn.addEventListener("click", () => closeSearch(view));
  repBtn.addEventListener("click", () => replaceCurrent(view));
  repAllBtn.addEventListener("click", () => replaceAll(view));

  sync();
  return {
    dom,
    top: true,
    update(update) {
      if (
        update.docChanged ||
        update.selectionSet ||
        update.transactions.some((t) =>
          t.effects.some((e) => e.is(setSearchState)),
        )
      )
        sync();
    },
  };
}

export function searchExtension(tr: (key: string) => string): Extension {
  return [
    searchStateField,
    searchDecorationsField,
    showPanel.from(searchStateField, (s) =>
      s.open ? (view) => createSearchPanel(view, tr) : null,
    ),
    Prec.high(
      keymap.of([
        { key: "Mod-f", run: (view) => openSearch(view, false) },
        { key: "Mod-h", run: (view) => openSearch(view, true) },
        { key: "Escape", run: closeSearch },
      ]),
    ),
  ];
}
