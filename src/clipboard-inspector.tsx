import { invoke } from "@tauri-apps/api/core";
import { fromHtml } from "hast-util-from-html";
import { useMemo, useRef, useState } from "react";
import { useInterfaceText } from "./i18n";

type Snapshot = {
  targets: string[];
  formats: { name: string; bytes: number | null; text: string | null }[];
};

// Parse into inert HAST only. The original string is displayed separately.
export function markers(html: string) {
  const counts = new Map<string, number>();
  const add = (name: string) => counts.set(name, (counts.get(name) ?? 0) + 1);
  try {
    const stack = [...fromHtml(html, { fragment: true }).children];
    while (stack.length) {
      const node = stack.pop()!;
      if (node.type !== "element") continue;
      const { tagName: tag, properties: p } = node;
      if (
        /^(math|msub|msup|msubsup|mfrac|mrow|mo|semantics|annotation|sub|sup|svg)$/.test(
          tag,
        )
      )
        add(tag);
      if (tag === "annotation" && /tex/i.test(String(p.encoding)))
        add("TeX annotation");
      if (tag === "script" && /^math\/tex/i.test(String(p.type)))
        add("math/tex");
      const classes = String(p.className ?? "");
      if (tag.startsWith("mjx-") || /mathjax|mjx-/i.test(classes))
        add("MathJax");
      if (/katex/i.test(classes)) add("KaTeX");
      for (const [key, name] of Object.entries({
        ariaLabel: "aria-label",
        ariaHidden: "aria-hidden",
        alttext: "alttext",
        dataTex: "data-tex",
        dataMathml: "data-mathml",
      }))
        if (key in p) add(name);
      for (const m of String(p.style ?? "").matchAll(
        /(?:^|;)\s*(vertical-align|top|bottom|transform|position)\s*:/gi,
      ))
        add("CSS " + m[1].toLowerCase());
      for (const child of node.children) stack.push(child);
    }
    return [...counts].map(([key, n]) => key + " × " + n).join(" · ");
  } catch {
    return null;
  }
}

function SnapshotView({ snapshot }: { snapshot: Snapshot }) {
  const tr = useInterfaceText();
  const [format, select] = useState(0);
  const [escaped, toggle] = useState(false);
  const { formats, targets } = snapshot;
  const html = formats.find((f) => f.name.toLowerCase() === "text/html")?.text;
  const summary = useMemo(() => markers(html ?? ""), [html]);
  const different =
    new Set(
      formats
        .filter((f) => f.name.toLowerCase() !== "text/html" && f.text !== null)
        .map((f) => f.text),
    ).size > 1;
  const current = formats[format];
  return (
    <>
      <details>
        <summary>{tr("Available clipboard formats")}</summary>
        {targets.join(", ")}
      </details>
      <p>
        <b>{tr("HTML math markers")}</b>{" "}
        {summary === null ? tr("Unavailable") : summary || tr("None detected")}
      </p>
      {different && <small>{tr("Plain text formats differ.")}</small>}
      <div className="row">
        {formats.map((f, i) => (
          <button
            key={f.name}
            aria-pressed={i === format}
            onClick={() => select(i)}
          >
            {f.name}
          </button>
        ))}
      </div>
      {current ? (
        <>
          <div className="row">
            <small>
              {current.bytes === null
                ? tr("Unavailable")
                : tr("{size} bytes", { size: current.bytes })}
            </small>
            <button aria-pressed={escaped} onClick={() => toggle(!escaped)}>
              {tr("Show Unicode escapes")}
            </button>
          </div>
          {current.text === null ? (
            <p>{tr("Unreadable or larger than 1 MiB.")}</p>
          ) : (
            <pre tabIndex={0} dir="ltr">
              {escaped
                ? JSON.stringify(current.text).replace(
                    /[^ -~]/g,
                    (c) =>
                      "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"),
                  )
                : current.text.replaceAll("\0", "␀")}
            </pre>
          )}
        </>
      ) : (
        <p>{tr("No supported text formats.")}</p>
      )}
    </>
  );
}

function InspectorBody() {
  const tr = useInterfaceText();
  const [browser, select] = useState("Firefox");
  const [slots, set] = useState<Record<string, Snapshot | undefined>>({});
  const [busy, reading] = useState(false);
  const [error, failed] = useState(false);
  async function read() {
    reading(true);
    failed(false);
    set({ ...slots, [browser]: undefined });
    try {
      const snapshot = await invoke<Snapshot>("inspect_statement_clipboard");
      set({ ...slots, [browser]: snapshot });
    } catch {
      failed(true);
    } finally {
      reading(false);
    }
  }
  const current = slots[browser];
  return (
    <>
      <p>
        {tr(
          "Copy a public expression in your browser, select its tab here and read the clipboard. Closing clears both snapshots.",
        )}
      </p>
      <div className="row">
        {["Firefox", "Chromium"].map((b) => (
          <button
            key={b}
            disabled={busy}
            aria-pressed={browser === b}
            onClick={() => {
              select(b);
              failed(false);
            }}
          >
            {b}
          </button>
        ))}
        <button className="primary" disabled={busy} onClick={read}>
          {tr(busy ? "Reading…" : "Read clipboard")}
        </button>
        <button
          disabled={busy || !current}
          onClick={() => set({ ...slots, [browser]: undefined })}
        >
          {tr("Clear snapshot")}
        </button>
      </div>
      {error && (
        <p role="status">
          {tr("Cannot read the clipboard. Copy an expression and try again.")}
        </p>
      )}
      {current && <SnapshotView key={browser} snapshot={current} />}
    </>
  );
}

export function ClipboardInspector() {
  const tr = useInterfaceText();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
        }}
      >
        {tr("Clipboard diagnostics")}
      </button>
      <dialog
        className="clipboard-inspector"
        aria-label={tr("Clipboard diagnostics")}
        ref={dialog}
        onClose={() => setOpen(false)}
      >
        <div className="row">
          <b>{tr("Clipboard diagnostics")}</b>
          <button onClick={() => dialog.current?.close()}>{tr("Close")}</button>
        </div>
        {open && <InspectorBody />}
      </dialog>
    </>
  );
}
