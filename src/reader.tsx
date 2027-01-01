import { useInterfaceText } from "./i18n";
import { createElement, memo, useEffect, useRef, useState } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";

type Block =
  | string
  | null
  | { math: string }
  | { image: string; alt: string }
  | { samples: true }
  | { tag: string; children: Block[]; colSpan?: number; rowSpan?: number };
export type Imported = {
  companion: boolean;
  title: string;
  body: Block[];
  tests: { input: string; output: string }[];
  batch: boolean;
  incomplete: boolean;
  locale: string | null;
  identified: boolean;
};
export type Library = { selected?: string; versions: Record<string, Imported> };

export function Formula({
  tex,
  display = false,
}: {
  tex: string;
  display?: boolean;
}) {
  const tr = useInterfaceText();
  const node = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const target = node.current!;
    target.removeAttribute("title");
    try {
      if (tex.length > 4096) throw Error();
      katex.render(tex, target, {
        displayMode: display,
        trust: false,
        strict: "error",
        maxSize: 20,
        maxExpand: 500,
        macros: {},
        throwOnError: true,
      });
    } catch {
      target.textContent = tex;
      target.title = tr("Unsupported formula · original TeX");
    }
  }, [tex, tr, display]);
  return (
    <span
      className={display ? "formula display-formula" : "formula"}
      ref={node}
    />
  );
}

export function Example({ label, text }: { label: string; text: string }) {
  const tr = useInterfaceText();
  const [message, set] = useState("Copy");
  return (
    <div className="sample">
      <div className="line">
        <b>{label}</b>
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text);
              set("Copied");
            } catch {
              set("Select text · Ctrl+C");
            }
          }}
        >
          {tr(message)}
        </button>
      </div>
      <pre>{text}</pre>
    </div>
  );
}

const tags = new Set(
  "div h3 span p pre br sup sub b strong em i ul ol li table thead tbody tr th td code u hr s".split(
    " ",
  ),
);

export const Reader = memo(function Reader({ item }: { item: Imported }) {
  const tr = useInterfaceText();
  const examples = (
    <div key="examples">
      {!item.batch && (
        <small>
          {tr("Display only · batch input and output not confirmed")}
        </small>
      )}
      {item.tests.map((test, i) => (
        <div key={i}>
          <Example
            key={"in" + test.input}
            label={tr("Input {number}", { number: i + 1 })}
            text={test.input}
          />
          <Example
            key={"out" + test.output}
            label={tr("Output {number}", { number: i + 1 })}
            text={test.output}
          />
        </div>
      ))}
    </div>
  );
  function render(block: Block, i: number): React.ReactNode {
    if (block === null) return null;
    if (typeof block === "string")
      return block
        .split(/(\$\$\$[\s\S]*?\$\$\$)/g)
        .map((part, k) =>
          k % 2 ? <Formula key={k} tex={part.slice(3, -3)} /> : part,
        );
    if ("samples" in block) return examples;
    if ("math" in block) return <Formula key={i} tex={block.math} />;
    if ("image" in block)
      return block.image.startsWith("data:image/png;base64,") ? (
        <img key={i} alt={block.alt} src={block.image} />
      ) : null;
    if (!tags.has(block.tag)) return null;
    const props = {
      key: i,
      colSpan: block.colSpan ?? undefined,
      rowSpan: block.rowSpan ?? undefined,
    };
    return createElement(
      block.tag,
      props,
      ["br", "hr"].includes(block.tag) ? undefined : block.children.map(render),
    );
  }
  return (
    <div className="reading">
      {item.companion ? (
        <>
          <h3>{item.title}</h3>
          <p>{tr("Competitive Companion · limits and examples only")}</p>
        </>
      ) : (
        item.incomplete && (
          <p className="warning">
            {tr("Partial import · some content or formatting is unavailable.")}
          </p>
        )
      )}
      {item.body.map(render)}
      {item.tests.length > 0 &&
        !item.body.some((b) => b && typeof b === "object" && "samples" in b) &&
        examples}
    </div>
  );
});
