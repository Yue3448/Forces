import { prose, isProse, notation } from "./math-context";
import type { Element } from "hast";
import type { PhrasingContent } from "mdast";

export function inline(value: string, arrays: Set<string>): PhrasingContent[] {
  const infer = isProse(value);
  const result: PhrasingContent[] = [];
  if (value.length > 16384) return [{ type: "text", value }];
  const pattern =
    /(`+)([^`]*?)\1|(?<![\\$])(\${1,3})(?![\s$])(.+?)(?<![\\\s$])\3(?!\$)|\\\((.+?)\\\)|\\\[(.+?)\\\]/g;
  let start = 0;
  for (const m of value.matchAll(pattern)) {
    result.push(...prose(value.slice(start, m.index), infer, arrays));
    if (m[1]) result.push({ type: "inlineCode", value: m[2] });
    else result.push({ type: "inlineMath", value: m[4] ?? m[5] ?? m[6] });
    start = m.index + m[0].length;
  }
  return result.concat(prose(value.slice(start), infer, arrays));
}

export function classes(n: Element) {
  return Array.isArray(n.properties.className) ? n.properties.className : [];
}
export function texScript(n: Element) {
  return (
    n.tagName === "script" &&
    /^math\/tex(?:\s*;\s*mode\s*=\s*display)?$/i.test(String(n.properties.type))
  );
}
function text(n: Element) {
  return n.children
    .map((c) => (c.type === "text" ? c.value : ""))
    .join("")
    .trim();
}

// Translate only recognized presentation trees. An unknown child invalidates
// the whole expression so that a missing operand cannot go unnoticed.
function presentation(n: Element, depth = 0): string | undefined {
  if (depth > 80) return;
  const tag = n.tagName;
  const children = n.children.filter((c) => c.type === "element");
  if (tag === "semantics" && children.length)
    return presentation(children[0], depth + 1);
  if (!children.length) {
    const token = text(n);
    if (
      ["mi", "mn", "mo"].includes(tag) &&
      token &&
      !/[\\$%#&_^~]/.test(token)
    ) {
      if (token === "{" || token === "}") return "\\" + token;
      if (!/[{}]/.test(token)) return notation(token);
    }
    return;
  }
  if (text(n)) return;
  const args = children.map((c) => presentation(c, depth + 1));
  if (args.some((v) => !v)) return;
  const [a, b, c] = args;
  if (["math", "mrow", "mstyle"].includes(tag)) return args.join(" ");
  if (tag === "msqrt") return `\\sqrt{${args.join(" ")}}`;
  if (args.length === 2) {
    if (tag === "mfrac" && n.properties.linethickness === undefined)
      return `\\frac{${a}}{${b}}`;
    if (tag === "mroot") return `\\sqrt[${b}]{${a}}`;
    if (tag === "msub" || tag === "msup")
      return `{${a}}${tag === "msub" ? "_" : "^"}{${b}}`;
  }
  if (
    args.length === 3 &&
    (tag === "msubsup" || (tag === "munderover" && a === "∑"))
  )
    return `{${a}}_{${b}}^{${c}}`;
}

export function recoverFormula(n: Element) {
  const stack = [n];
  let math: Element | undefined;
  let source: string | undefined;
  while (stack.length) {
    const node = stack.pop()!;
    if (node.tagName === "math") math = node;
    if (
      node.tagName === "annotation" &&
      /^(application|text)\/(x-)?(la)?tex$/i.test(
        String(node.properties.encoding),
      ) &&
      text(node)
    ) {
      source = text(node);
      break;
    }
    if (texScript(node)) source = text(node);
    if (typeof node.properties.dataTex === "string")
      source = node.properties.dataTex;
    for (const c of node.children)
      if (
        c.type === "element" &&
        (texScript(c) ||
          !["script", "style", "template", "svg"].includes(c.tagName))
      )
        stack.push(c);
  }
  const label = n.properties.ariaLabel ?? math?.properties.alttext;
  return {
    tex:
      source ||
      (math && presentation(math)) ||
      (typeof label === "string" && /^\\|[_^]/.test(label) ? label : undefined),
    display:
      classes(n).some((c) =>
        /^(katex-display|MathJax_Display)$/.test(String(c)),
      ) ||
      [n.properties.display, math?.properties.display].some(
        (d) => d === "block" || d === "true",
      ) ||
      String(n.properties.type).includes("display"),
  };
}

// Process the sanitized tree only after saving its literal HTML for recovery.
export function htmlScripts(parent: Pick<Element, "children">) {
  const out: Element["children"] = [];
  for (const node of parent.children) {
    if (
      node.type === "element" &&
      !["pre", "code", "inline-tex", "block-tex"].includes(node.tagName)
    )
      htmlScripts(node);
    const last = out.at(-1);
    if (last?.type === "text" && node.type === "text") {
      last.value += node.value;
      continue;
    }
    if (
      node.type === "element" &&
      ["sub", "sup"].includes(node.tagName) &&
      last?.type === "text"
    ) {
      const base = last.value.match(/(?<![\p{L}\p{N}_\\])([a-zA-Z]|\d+)$/u);
      const parts = node.children.map((child) => {
        if (child.type === "text" && /^[a-zA-Z0-9+() −-]+$/.test(child.value))
          return notation(child.value);
        if (child.type === "element" && child.tagName === "inline-tex")
          return text(child);
      });
      if (base && parts.length && parts.every(Boolean)) {
        last.value = last.value.slice(0, base.index);
        if (!last.value) out.pop();
        out.push({
          type: "element",
          tagName: "inline-tex",
          properties: {},
          children: [
            {
              type: "text",
              value:
                base[1] +
                (node.tagName === "sub" ? "_" : "^") +
                "{" +
                parts.join("") +
                "}",
            },
          ],
        });
        continue;
      }
    }
    out.push(node);
  }
  // Join only explicit script runs with a complete separator. Keep the
  // surrounding prose and parentheses outside the math delimiters.
  const joined: Element["children"] = [];
  for (const node of out) {
    if (
      node.type === "element" &&
      node.tagName === "inline-tex" &&
      /^([a-zA-Z]|\d+)[_^]\{/.test(text(node))
    ) {
      const gap = joined.at(-1),
        previous = joined.at(-2);
      let value = text(node);
      if (gap?.type === "text") {
        if (
          previous?.type === "element" &&
          previous.tagName === "inline-tex" &&
          /^\s*(?:,(?:\s*(?:…|\.{3})\s*,)?|[≤≥×·⋅])\s*$/.test(gap.value)
        ) {
          value =
            text(previous) + notation(gap.value.replace("...", "…")) + value;
          joined.splice(-2);
        } else {
          const prefix = gap.value.match(/(?<![\p{L}\p{N}_.])\d+\s*[≤≥]\s*$/u);
          if (prefix) {
            value = notation(prefix[0]) + value;
            gap.value = gap.value.slice(0, prefix.index);
            if (!gap.value) joined.pop();
          }
        }
      }
      node.children = [{ type: "text", value }];
    }
    joined.push(node);
  }
  parent.children = joined;
}
