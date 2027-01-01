import { useState } from "react";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkMath from "remark-math";
import remarkGfm from "remark-gfm";
import { visit, SKIP } from "unist-util-visit";
import { isProse, scan, type Observation } from "./math-context";
import { Formula } from "./reader";
import { useInterfaceText } from "./i18n";

const parser = unified().use(remarkParse).use(remarkMath).use(remarkGfm);

// Inspect prose ranges in the current draft. Never serialize the whole document
// to apply a correction, as that would rewrite unrelated manual edits.
export function suggestions(source: string) {
  const items: Observation[] = [];
  try {
    const tree = parser.parse(source);
    visit(tree, (node) => {
      if (
        node.type === "link" ||
        node.type === "linkReference" ||
        node.type === "delete"
      )
        return SKIP;
      if (node.type !== "text" || !node.position) return;
      const start = node.position.start.offset!;
      const raw = source.slice(start, node.position.end.offset);
      for (const line of raw.matchAll(/[^\n]+/g)) {
        if (!isProse(line[0])) continue;
        for (const item of scan(line[0], new Set())) {
          if (item.ambiguous)
            items.push({ ...item, start: start + line.index + item.start });
        }
      }
    });
  } catch {
    return [];
  }
  return items;
}

export function MathReview({
  source,
  apply,
  close,
}: {
  source: string;
  apply: (value: string) => void;
  close: () => void;
}) {
  const tr = useInterfaceText();
  const [queue, setQueue] = useState(() => suggestions(source));
  const [edit, setEdit] = useState<string>();
  const [item, ...rest] = queue;
  const tex = edit ?? item?.tex ?? "";
  function next(accept: boolean) {
    const end = item.start + item.original.length;
    const replacement = "$" + tex.trim() + "$";
    if (accept)
      apply(source.slice(0, item.start) + replacement + source.slice(end));
    setQueue(
      accept
        ? rest.map((m) => ({
            ...m,
            start: m.start + replacement.length - item.original.length,
          }))
        : rest,
    );
    setEdit(undefined);
  }
  return (
    <div className="sample-review math-review">
      {item ? (
        <fieldset>
          <legend>
            {tr("Ambiguous expression")} · {queue.length}
          </legend>
          <p>
            {tr("Original expression")} <code>{item.original}</code>
          </p>
          <label>
            {tr("Suggested LaTeX")}
            <textarea
              rows={2}
              spellCheck={false}
              value={tex}
              onChange={(e) => setEdit(e.target.value)}
            />
          </label>
          <div className="reading">
            <Formula tex={tex} />
          </div>
          <div className="row">
            <button
              className="primary"
              disabled={!tex.trim() || /[\r\n$]/.test(tex) || tex.length > 4096}
              onClick={() => next(true)}
            >
              {tr("Accept")}
            </button>
            <button onClick={() => next(false)}>{tr("Reject")}</button>
          </div>
        </fieldset>
      ) : (
        <p>{tr("No more math suggestions.")}</p>
      )}
      <button onClick={close}>{tr("Preview Markdown")}</button>
    </div>
  );
}
