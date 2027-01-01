import type { PhrasingContent } from "mdast";
const scripts = ["⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁽⁾ⁱⁿ", "₀₁₂₃₄₅₆₇₈₉₊₋₍₎ᵢₙ"];
export function notation(value: string) {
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
    .replace(/([_^])(\d{2,})/g, "$1{$2}")
    .replace(/<=|≤/g, "\\le ")
    .replace(/>=|≥/g, "\\ge ")
    .replace(/×/g, "\\times ")
    .replace(/[·⋅]/g, "\\cdot ")
    .replace(/≠/g, "\\ne ")
    .replace(/…/g, "\\ldots ")
    .replace(/−/g, "-")
    .replace(/ +/g, " ");
}

const atom = String.raw`(?:[a-zA-Z]|\d+)(?:[_^](?:\{[a-zA-Z0-9+\-]+\}|\d+|[ijkmn])|[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁽⁾ⁱⁿ₀₁₂₃₄₅₆₇₈₉₊₋₍₎ᵢₙ])*`;
export function isProse(value: string) {
  // Avoid guessing inside programming syntax, including assignments and comments.
  return (
    value.length <= 8192 &&
    !/(?:;\s*$|\b(?:console\.|printf?\(|assert\b|cout\b|cin\b)|<<|>>|\/\/|=>|==|!=|(?<![<>])=|\+\+|--|^\s*(?:#|def |return |print\(|if\b|while\b|for\b|import |class |const |let |var )|\w\[|\b\w+\([^()]*[_^][^()]*\)(?!\w))/m.test(
      value.replace(/\bO\([^()]*\)/g, ""),
    )
  );
}

const operand = String.raw`(?:[a-z][ij](?:[ \t]*[+−-][ \t]*\d+)?|-?${atom})`;
const operator = String.raw`[ \t]*(?:<=|>=|≤|≥|≠|<|>|×|·|⋅)[ \t]*`;
const tokens = new RegExp(
  String.raw`(?<![\p{L}\p{N}_.\\])(?:` +
    String.raw`(?<declaration>(?:array|sequence|Array|Sequence|массив|Массив) +(?<name>[a-z]))|` +
    String.raw`(?<sequence>(?<base>[a-z])1 *, *\k<base>2 *, *(?:…|\.{3}) *, *\k<base>(?<end>[nm]))|` +
    String.raw`(?<cost>O\((?:${atom})(?: +log +${atom}| *[×·⋅] *${atom})?\))|` +
    String.raw`${operand}(?:${operator}${operand})*)(?![\p{L}\p{N}_^]|\.\w)`,
  "gu",
);
export type Observation = {
  start: number;
  original: string;
  tex: string;
  ambiguous: boolean;
};

export function scan(value: string, arrays: Set<string>) {
  const found: Observation[] = [];
  for (const m of value.matchAll(tokens)) {
    const original = m[0],
      { declaration, name, sequence, base, end, cost } = m.groups!;
    if (declaration) {
      arrays.add(name);
      continue;
    }
    let tex = notation(original),
      ambiguous = false;
    if (sequence) {
      arrays.add(base);
      tex = base + "_1," + base + "_2,\\ldots," + base + "_" + end;
    } else if (cost) tex = tex.replace("log", "\\log");
    else {
      const relation = /[≤≥≠<>]/.test(original);
      const indexed = original.match(/[a-z][ij]/g) ?? [];
      if (
        !relation &&
        !/[_^⁰¹²³⁴⁵⁶⁷⁸⁹ⁱⁿ₀₁₂₃₄₅₆₇₈₉ᵢₙ×·⋅]/.test(original) &&
        !indexed.some((id) => arrays.has(id[0])) &&
        !/[a-z][ij] *[+−-]/.test(original)
      )
        continue;
      // Transform only recognized operands, before introducing TeX commands.
      tex = notation(
        original
          .replace(
            /([a-z])([ij])(?: *([+−-]) *(\d+))?/g,
            (_, letter, i, op, n) => {
              if (op || !arrays.has(letter)) ambiguous = true;
              return letter + "_" + (op ? "{" + i + op + n + "}" : i);
            },
          )
          .replace(/\b10([1-9]|1[0-8])\b/g, (literal, power) => {
            if (!relation) return literal;
            ambiguous = true;
            return "10^{" + power + "}";
          }),
      );
    }
    found.push({ start: m.index, original, tex, ambiguous });
  }
  return found;
}

export function prose(
  value: string,
  infer: boolean,
  arrays: Set<string>,
): PhrasingContent[] {
  const result: PhrasingContent[] = [];
  let start = 0;
  if (infer)
    for (const m of scan(value, arrays)) {
      if (m.ambiguous) continue;
      result.push(
        { type: "text", value: value.slice(start, m.start) },
        { type: "inlineMath", value: m.tex },
      );
      start = m.start + m.original.length;
    }
  result.push({ type: "text", value: value.slice(start) });
  return result;
}
