import type { Element } from "hast";
import type { PhrasingContent } from "mdast";

const scripts = ["⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁽⁾ⁱⁿ", "₀₁₂₃₄₅₆₇₈₉₊₋₍₎ᵢₙ"];
function notation(value: string) {
  return value
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁽⁾ⁱⁿ]+|[₀₁₂₃₄₅₆₇₈₉₊₋₍₎ᵢₙ]+/g, (group) => {
      const sup = scripts[0].includes(group[0]);
      return (
        (sup ? "^" : "_") +
        "{" +
        Array.from(
          group,
          (c) => "0123456789+-()in"[scripts[sup ? 0 : 1].indexOf(c)],
        ).join("") +
        "}"
      );
    })
    .replace(/<=|≤/g, "\\le ")
    .replace(/>=|≥/g, "\\ge ")
    .replace(/−/g, "-")
    .replace(/ +/g, " ");
}

const atom = String.raw`(?:[a-zA-Z]|\d+)(?:[_^](?:\{[a-zA-Z0-9+\-]+\}|\d+|[ijkmn])|[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁽⁾ⁱⁿ₀₁₂₃₄₅₆₇₈₉₊₋₍₎ᵢₙ])*`;
const expression = new RegExp(
  String.raw`(?<![\p{L}\p{N}_.\\])(?:O\(${atom}\)|${atom}(?:[ \t]*(?:<=|>=|≤|≥|<|>)[ \t]*${atom})*)(?![\p{L}\p{N}_^]|\.\w)`,
  "gu",
);

function prose(value: string, infer: boolean): PhrasingContent[] {
  if (!infer) return [{ type: "text", value }];
  const result: PhrasingContent[] = [];
  let start = 0;
  for (const m of value.matchAll(expression)) {
    if (!/[_^⁰¹²³⁴⁵⁶⁷⁸⁹ⁱⁿ₀₁₂₃₄₅₆₇₈₉ᵢₙ≤≥]|[<>]=|^O\(/.test(m[0])) continue;
    result.push(
      { type: "text", value: value.slice(start, m.index) },
      { type: "inlineMath", value: notation(m[0]) },
    );
    start = m.index + m[0].length;
  }
  result.push({ type: "text", value: value.slice(start) });
  return result;
}

export function inline(value: string): PhrasingContent[] {
  // Avoid guessing inside programming syntax, including assignments and comments.
  const infer =
    value.length <= 8192 &&
    !/(?:;\s*$|\/\/|=>|==|!=|(?<![<>])=|\+\+|--|^\s*(?:#|def |return |print\(|if\b|while\b|for\b|import |class |const |let |var )|\w\[|\b\w+\([^()]*[_^][^()]*\)(?!\w))/m.test(
      value.replace(/\bO\([^()]*\)/g, ""),
    );
  const result: PhrasingContent[] = [];
  if (value.length > 16384) return [{ type: "text", value }];
  const pattern =
    /(`+)([^`]*?)\1|(?<![\\$])(\${1,3})(?![\s$])(.+?)(?<![\\\s$])\3(?!\$)|\\\((.+?)\\\)|\\\[(.+?)\\\]/g;
  let start = 0;
  for (const m of value.matchAll(pattern)) {
    result.push(...prose(value.slice(start, m.index), infer));
    if (m[1]) result.push({ type: "inlineCode", value: m[2] });
    else result.push({ type: "inlineMath", value: m[4] ?? m[5] ?? m[6] });
    start = m.index + m[0].length;
  }
  return result.concat(prose(value.slice(start), infer));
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
