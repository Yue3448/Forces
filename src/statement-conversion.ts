import { visit } from "unist-util-visit";
import { toHtml } from "hast-util-to-html";
import {
  inline,
  recoverFormula,
  htmlScripts,
  texScript,
  classes as classList,
} from "./statement-math";
import { fromHtml } from "hast-util-from-html";
import { toMdast } from "hast-util-to-mdast";
import { toText } from "hast-util-to-text";
import { toMarkdown } from "mdast-util-to-markdown";
import { gfmTableToMarkdown } from "mdast-util-gfm-table";
import { fromMarkdown } from "mdast-util-from-markdown";
import { mathToMarkdown, type Math as MathBlock } from "mdast-util-math";
import { toString } from "mdast-util-to-string";
import type { Element, ElementContent, Root as HtmlRoot } from "hast";
import type { Code, PhrasingContent, Root, RootContent } from "mdast";

export type Clip = { format: "html" | "text"; data: string };
export type Sample = { input: string; output: string };
export type StatementLanguage = "en" | "ru" | "unknown";

const examples = /^(examples?|sample tests?|примеры?|примеры? тестов)$/i;
const sections =
  /^(input( specification)?|output( specification)?|notes?|constraints|входные данные|выходные данные|примечани[ея]|ограничения)$/i;
const limits =
  /^(time limit|memory limit|ограничение по времени|ограничение по памяти)(?:\s|:|$)/i;
const label = (s: string) => s.trim().replace(/:$/, "");

function sampleKind(s: string, inExamples: boolean) {
  const name = label(s).toLowerCase();
  if (/^(sample input|пример ввода|ввод примера)$/.test(name))
    return "sample-input";
  if (/^(sample output|пример вывода|вывод примера)$/.test(name))
    return "sample-output";
  if (inExamples && /^(input|ввод|входные данные)$/.test(name))
    return "sample-input";
  if (inExamples && /^(output|вывод|выходные данные)$/.test(name))
    return "sample-output";
}

const serialize = (tree: Root | RootContent) =>
  toMarkdown(tree, {
    fences: true,
    bullet: "-",
    extensions: [mathToMarkdown(), gfmTableToMarkdown()],
  });

function plainTree(source: string): Root {
  const arrays = new Set<string>();
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const children: RootContent[] = [];
  let inExamples = false;
  let paragraph: PhrasingContent[] = [];
  function flush() {
    if (paragraph.length)
      children.push({ type: "paragraph", children: paragraph });
    paragraph = [];
  }
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i],
      title = label(line);
    const kind = sampleKind(title, inExamples);
    const fence = line.match(/^ {0,3}(`{3,}|~{3,})([\w+-]*)(?:[ \t].*)?$/);
    if (/^(?: {4}|\t)/.test(line)) {
      flush();
      let end = i + 1;
      while (end < lines.length && /^(?: {4}|\t)/.test(lines[end])) end++;
      children.push({ type: "code", value: lines.slice(i, end).join("\n") });
      i = end - 1;
      continue;
    }
    if (fence) {
      let end = i + 1;
      const closing = new RegExp(
        "^ {0,3}" + fence[1][0] + "{" + fence[1].length + ",}\\s*$",
      );
      while (end < lines.length && !closing.test(lines[end])) end++;
      flush();
      children.push({
        type: "code",
        lang: fence[2] || undefined,
        value: lines.slice(i + 1, end).join("\n"),
      });
      i = end;
      continue;
    }
    const display =
      line.match(/^\s*\$\$(?!\$)(.+?)(?<!\$)\$\$\s*$/) ??
      line.match(/^\s*\\\[(.+?)\\\]\s*$/);
    if (display) {
      flush();
      children.push({ type: "math", value: display[1] });
    } else if (kind) {
      flush();
      let end = i + 1;
      while (
        end < lines.length &&
        !sampleKind(lines[end], inExamples) &&
        !sections.test(label(lines[end])) &&
        !examples.test(label(lines[end]))
      )
        end++;
      children.push({
        type: "heading",
        depth: 3,
        children: [{ type: "text", value: line }],
      });
      if (end > i + 1) {
        const value =
          lines.slice(i + 1, end).join("\n") + (end < lines.length ? "\n" : "");
        children.push({ type: "code", lang: kind, value });
      }
      i = end - 1;
    } else if (
      examples.test(title) ||
      sections.test(title) ||
      (!children.length &&
        !paragraph.length &&
        (/^[A-ZА-Я]\d*\.\s+\S/u.test(line) || limits.test(lines[i + 1] ?? "")))
    ) {
      flush();
      const depth = examples.test(title) || sections.test(title) ? 2 : 1;
      children.push({ type: "heading", depth, children: inline(line, arrays) });
      inExamples = examples.test(title);
    } else if (/^\s*(\$\$|\\\[)\s*$/.test(line)) {
      const closing = line.trim() === "$$" ? "$$" : "\\]";
      let end = i + 1;
      while (end < lines.length && lines[end].trim() !== closing) end++;
      if (end < lines.length) {
        flush();
        children.push({
          type: "math",
          value: lines.slice(i + 1, end).join("\n"),
        });
        i = end;
      } else paragraph.push({ type: "text", value: line }, { type: "break" });
    } else if (!line.trim()) flush();
    else if (limits.test(line)) {
      flush();
      children.push({ type: "paragraph", children: inline(line, arrays) });
    } else if (/^(?:[-•*]|\d{1,6}\.) \S/.test(line)) {
      const prefix = line.slice(0, line.indexOf(" ") + 1);
      const number = Number.parseInt(prefix, 10);
      const ordered = Number.isFinite(number);
      flush();
      let list = children.at(-1);
      if (
        list?.type !== "list" ||
        list.ordered !== ordered ||
        (ordered && (list.start ?? 1) + list.children.length !== number)
      ) {
        list = {
          type: "list",
          ordered,
          start: ordered ? number : undefined,
          children: [],
        };
        children.push(list);
      }
      list.children.push({
        type: "listItem",
        children: [
          {
            type: "paragraph",
            children: inline(line.slice(prefix.length), arrays),
          },
        ],
      });
    } else {
      if (paragraph.length) paragraph.push({ type: "break" });
      paragraph.push(...inline(line, arrays));
    }
  }
  flush();
  return { type: "root", children };
}

const active = new Set(
  "script style head iframe form input select textarea button svg object embed audio video template noscript link base".split(
    " ",
  ),
);
const supported = new Set(
  "div span p pre br code h1 h2 h3 h4 h5 h6 strong b em i sup sub ul ol li table thead tbody tfoot tr td th hr blockquote".split(
    " ",
  ),
);

function preText(children: ElementContent[]): string {
  const wrapped = children.some(
    (n) => n.type === "element" && n.tagName === "div",
  );
  return children
    .map((n) => {
      if (n.type === "text") return wrapped && !n.value.trim() ? "" : n.value;
      if (n.type !== "element" || active.has(n.tagName)) return "";
      if (n.tagName === "br") return "\n";
      const text = preText(n.children);
      return n.tagName === "div" ? (text === "\n" ? "" : text) + "\n" : text;
    })
    .join("");
}

// Keep a text-only recovery path even when complex markup exceeds converter limits.
function recoveryText(tree: HtmlRoot) {
  const pieces: string[] = [];
  const stack = [...tree.children].reverse();
  while (stack.length) {
    const n = stack.pop()!;
    if (n.type === "text") pieces.push(n.value);
    else if (
      n.type === "element" &&
      !n.properties.hidden &&
      !active.has(n.tagName)
    ) {
      if (["p", "div", "pre", "li", "tr", "br"].includes(n.tagName))
        pieces.push("\n");
      if (n.tagName === "img") pieces.push(String(n.properties.alt ?? ""));
      for (let i = n.children.length - 1; i >= 0; i--)
        stack.push(n.children[i]);
    }
  }
  return pieces.join("");
}

// When presentation MathML has no TeX annotation, retain its element structure
// as readable code. Flattening a fraction or exponent would change its meaning.
function mathSource(n: Element): string {
  const children = n.children
    .map((c) =>
      c.type === "text"
        ? c.value
        : c.type === "element" && !active.has(c.tagName)
          ? mathSource(c)
          : "",
    )
    .join("");
  return "<" + n.tagName + ">" + children + "</" + n.tagName + ">";
}

function htmlTree(tree: HtmlRoot) {
  const arrays = new Set<string>();
  let partial = false;
  let cells = 0,
    nodes = 0;
  function clean(
    n: ElementContent,
    depth: number,
    sample?: string,
  ): ElementContent[] {
    if (++nodes > 30000 || depth > 80) throw Error("complex");
    if (n.type === "text") return [n];
    if (n.type !== "element") return [];
    let tag = n.tagName;
    const classes = classList(n);
    if (classes.includes("input")) sample = "sample-input";
    if (classes.includes("output")) sample = "sample-output";
    if (
      tag === "pre" &&
      ["sample-input", "sample-output"].includes(
        String(n.properties.dataSample),
      )
    )
      sample = String(n.properties.dataSample);
    if ((active.has(tag) && !texScript(n)) || n.properties.hidden) return [];
    if (classes.includes("MathJax_Preview")) return [];
    if (
      sample &&
      tag !== "pre" &&
      (classes.includes("input") || classes.includes("output")) &&
      !n.children.some((c) => c.type === "element" && c.tagName === "pre")
    ) {
      const body = n.children.filter(
        (c) => c.type !== "element" || !classList(c).includes("title"),
      );
      return [
        {
          type: "element",
          tagName: "pre",
          properties: { sample },
          children: [{ type: "text", value: preText(body) }],
        },
      ];
    }
    if (tag === "code")
      return [
        {
          ...n,
          properties: {},
          children: [{ type: "text", value: preText(n.children) }],
        },
      ];
    if (
      tag === "math" ||
      tag === "mjx-container" ||
      classes.some((c) =>
        /^(katex|katex-display|MathJax|MathJax_Display|MathJax_SVG|MathJax_CHTML|MathJax_SVG_Display|mjx-chtml)$/.test(
          String(c),
        ),
      ) ||
      texScript(n) ||
      (tag === "span" && typeof n.properties.dataTex === "string")
    ) {
      const { tex, display } = recoverFormula(n);
      if (tex)
        return [
          {
            type: "element",
            tagName: display ? "block-tex" : "inline-tex",
            properties: {},
            children: [{ type: "text", value: tex }],
          },
        ];
      partial = true;
      const available = String(n.properties.ariaLabel ?? mathSource(n));
      return [
        {
          type: "element",
          tagName: "code",
          properties: {},
          children: [{ type: "text", value: available }],
        },
      ];
    }

    if (tag === "img") {
      partial = true;
      return [{ type: "text", value: String(n.properties.alt ?? "") }];
    }
    if (tag === "pre") {
      return [
        {
          ...n,
          properties: { sample },
          children: [{ type: "text", value: preText(n.children) }],
        },
      ];
    }
    if (tag === "td" || tag === "th") {
      if (++cells > 2000) throw Error("complex");
    }
    if (classes.includes("title")) tag = sample ? "h3" : "h1";
    if (classes.includes("section-title")) tag = "h2";
    const children = cleanChildren(n.children, depth + 1, sample);
    if (tag === "span") {
      const style = String(n.properties.style ?? "");
      const align = style.match(
        /(?:^|;)\s*vertical-align:\s*(sub|super)\s*(?:!important)?\s*(?:;|$)/i,
      );
      if (align) tag = align[1].toLowerCase() === "sub" ? "sub" : "sup";
      else {
        if (/(?:^|;)\s*(?:top|bottom|transform|vertical-align):/i.test(style))
          partial = true;
        return children;
      }
    }
    if (!supported.has(tag)) return children;
    return [
      {
        type: "element",
        tagName: tag,
        children,
        properties:
          tag === "ol" && typeof n.properties.start === "number"
            ? { start: n.properties.start }
            : {},
      },
    ];
  }
  function cleanChildren(
    nodes: HtmlRoot["children"],
    depth: number,
    sample?: string,
  ) {
    // MathJax 2 often leaves the source script immediately after the rendering.
    return nodes.flatMap((n, i) => {
      if (n.type === "doctype") return [];
      if (
        n.type === "element" &&
        classList(n).some((c) => String(c).startsWith("MathJax"))
      ) {
        let j = i + 1;
        while (nodes[j]?.type === "text" && !toText(nodes[j]).trim()) j++;
        const next = nodes[j];
        if (next?.type === "element" && texScript(next)) return [];
      }
      return clean(n, depth, sample);
    });
  }
  const cleaned = cleanChildren(tree.children, 0);
  tree.children = cleaned;
  // Serialize only allowlisted content, before Markdown whitespace processing.
  function recoveryNode(n: ElementContent): ElementContent {
    if (n.type !== "element") return n;
    if (n.tagName === "inline-tex" || n.tagName === "block-tex")
      return {
        ...n,
        tagName: "span",
        properties: {
          dataTex: preText(n.children),
          display: n.tagName === "block-tex" ? "block" : "inline",
        },
      };
    if (n.tagName === "pre") {
      // HTML parsing consumes the first LF immediately after a pre start tag.
      const value = preText(n.children);
      return {
        ...n,
        properties: { dataSample: n.properties.sample },
        children: [
          {
            type: "text",
            value: value.startsWith("\n") ? "\n" + value : value,
          },
        ],
      };
    }
    return { ...n, children: n.children.map(recoveryNode) };
  }
  const html = toHtml(cleaned.map(recoveryNode));
  const original = toText(tree);
  const body = { children: cleaned };
  htmlScripts(body);
  tree.children = body.children;
  const md = toMdast(tree, {
    document: true,
    newlines: true,
    handlers: {
      pre: (_, n) => ({
        type: "code",
        value: preText(n.children),
        lang: n.properties.sample as string | undefined,
      }),
      sup: (s, n) => [
        { type: "html", value: "<sup>" },
        ...s.all(n),
        { type: "html", value: "</sup>" },
      ],
      sub: (s, n) => [
        { type: "html", value: "<sub>" },
        ...s.all(n),
        { type: "html", value: "</sub>" },
      ],
      "inline-tex": (_, n) => ({
        type: "inlineMath",
        value: preText(n.children),
      }),
      "block-tex": (_, n) => ({ type: "math", value: preText(n.children) }),
    },
    nodeHandlers: {
      text: (_, n) => {
        const display =
          n.value.match(/^\s*\\\[([\s\S]+?)\\\]\s*$/) ??
          n.value.match(/^\s*\$\$(?!\$)([^$]+?)\$\$\s*$/);
        return display
          ? { type: "math", value: display[1].trim() }
          : inline(n.value, arrays);
      },
    },
  }) as Root;
  // HAST handlers may return a block inside a paragraph. A display delimiter
  // needs its own lines or remark-math can swallow the following paragraphs.
  md.children = md.children.flatMap((block): RootContent[] => {
    if (block.type !== "paragraph") return [block];
    const parts: RootContent[] = [];
    let run: PhrasingContent[] = [];
    for (const child of block.children as (PhrasingContent | MathBlock)[]) {
      if (child.type === "math") {
        if (run.length) parts.push({ type: "paragraph", children: run });
        parts.push(child);
        run = [];
      } else run.push(child);
    }
    if (run.length) parts.push({ type: "paragraph", children: run });
    return parts;
  });
  // Adjacent dollar delimiters otherwise become one longer delimiter.
  visit(md, "inlineMath", (_, index, parent) => {
    if (index && parent?.children[index - 1].type === "inlineMath") {
      parent.children.splice(index, 0, { type: "text", value: " " });
      return index + 2;
    }
  });
  let inExamples = false;
  for (let i = 0; i < md.children.length; i++) {
    const block = md.children[i];
    if (block.type !== "paragraph" && block.type !== "heading") continue;
    const title = label(toString(block));
    const kind = sampleKind(title, inExamples);
    if (examples.test(title)) inExamples = true;
    else if (sections.test(title) && !kind) inExamples = false;
    const next = md.children[i + 1];
    if (kind && next?.type === "code" && !next.lang) next.lang = kind;
    if (examples.test(title) || sections.test(title) || kind)
      md.children[i] = {
        type: "heading",
        depth: kind ? 3 : 2,
        children: block.children,
      };
  }
  return { original, html, markdown: serialize(md), partial };
}

export function convertStatement(clip: Clip) {
  let html: string | undefined,
    original = clip.data,
    markdown = "",
    fallback = false,
    partial = false;
  const tree =
    clip.format === "html"
      ? fromHtml(clip.data, { fragment: true })
      : undefined;
  if (tree) original = recoveryText(tree);
  try {
    if (tree) ({ original, html, markdown, partial } = htmlTree(tree));
    else markdown = serialize(plainTree(original));
    if (!markdown.trim()) throw Error("empty");
  } catch {
    // Preserve otherwise unreadable source literally. A code fence cannot execute HTML.
    if (!original.trim()) throw Error("empty");
    fallback = true;
    markdown = serialize({ type: "code", value: original });
  }
  const russian =
    /^(?:входные данные|выходные данные|примеры?|ограничение по времени)/im;
  const english = /^(?:input|output|examples?|time limit)\b/im;
  const ru = russian.test(original),
    en = english.test(original);
  const language: StatementLanguage = ru === en ? "unknown" : ru ? "ru" : "en";
  return { original, html, markdown, language, fallback, partial };
}

export function samplePairs(markdown: string): Sample[] {
  let root: Root;
  try {
    root = fromMarkdown(markdown);
  } catch {
    return [];
  }
  const blocks = root.children.filter(
    (b): b is Code =>
      b.type === "code" &&
      (b.lang === "sample-input" || b.lang === "sample-output"),
  );
  if (blocks.length % 2 || blocks.length > 200) return [];
  const tests: Sample[] = [];
  for (let i = 0; i < blocks.length; i += 2) {
    if (
      blocks[i].lang !== "sample-input" ||
      blocks[i + 1].lang !== "sample-output"
    )
      return [];
    tests.push({ input: blocks[i].value, output: blocks[i + 1].value });
  }
  return tests;
}
