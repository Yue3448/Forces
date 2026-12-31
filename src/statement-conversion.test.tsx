import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { convertStatement, samplePairs } from "./statement-conversion";
import { StatementMarkdown } from "./statement-markdown";
import { InterfaceLocaleContext } from "./i18n";

describe("clipboard conversion", () => {
  it("recognizes English sections while keeping exact original characters and sample terminators", () => {
    const data =
      "B. Counters\r\ntime limit per test 2 seconds\r\nmemory limit per test 64 MB\r\nCount $x_i$ ≤ 7.\r\nInput\r\nTwo counters.\r\nConstraints\r\n- Nonnegative\r\n- ≤ 7\r\nExamples\r\nInput\r\n 2\t1  \r\n\r\nOutput\r\n3\r\nInput\r\n0\r\nOutput\r\n none ";
    const copy = convertStatement({ format: "text", data });
    expect(copy).toEqual(convertStatement({ format: "text", data }));
    expect(copy.original).toBe(data);
    expect(copy.language).toBe("en");
    expect(copy.markdown).toContain("# B. Counters");
    expect(copy.markdown).toContain("## Constraints");
    expect(copy.markdown).toContain("$x_i$");
    expect(copy.markdown).toContain("- Nonnegative");
    expect(samplePairs(copy.markdown)).toEqual([
      { input: " 2\t1  \n\n", output: "3\n" },
      { input: "0\n", output: " none " },
    ]);
  });
  it("retains Russian sections, explicit display math and incomplete examples", () => {
    const copy = convertStatement({
      format: "text",
      data: "А. Отрезок\nВходные данные\nЧисло α.\n$$\nx_{1} \\le y\n$$\nВыходные данные\nПример\nВвод\n\t7\nПримечание\nЗнак ≤.",
    });
    expect(copy.language).toBe("ru");
    expect(copy.markdown).toContain("## Примечание");
    expect(copy.markdown).toContain("$$\nx_{1} \\le y\n$$");
    expect(samplePairs(copy.markdown)).toEqual([]);
  });
  it("converts HTML fragments, superscripts, tables, TeX and exact wrapped sample lines", () => {
    const copy = convertStatement({
      format: "html",
      data: '<div class="title">C. Лампы</div><div>Ограничение по времени: 1 с</div><p>x<sup>2</sup> + a<sub>i</sub> ≤ β<br>$$$n_i$$$</p><ul><li>один</li></ul><table><tr><th>α</th></tr><tr><td>12</td></tr></table><h2>Примеры</h2><div class="input"><div class="title">Ввод</div><pre><div>  1  </div><div><br></div><div>\t2</div></pre></div><div class="output"><pre>&lt;3&gt;<br> </pre></div><div class="input"><pre>   </pre></div><div class="output"><pre>0</pre></div>',
    });
    expect(copy.language).toBe("ru");
    expect(copy.markdown).toContain("<sup>2</sup>");
    expect(copy.markdown).toContain("$n_i$");
    expect(samplePairs(copy.markdown)).toEqual([
      { input: "  1  \n\n\t2\n", output: "<3>\n " },
      { input: "   ", output: "0" },
    ]);
    const html = renderToStaticMarkup(
      <InterfaceLocaleContext.Provider value="ru-RU">
        <StatementMarkdown source={copy.markdown} />
      </InterfaceLocaleContext.Provider>,
    );
    for (const element of [
      "<sup>2</sup>",
      "<sub>i</sub>",
      "<ul>",
      "<table>",
      "Копировать",
      "  1  \n\n\t2\n",
    ])
      expect(html).toContain(element);
  });
  it("keeps literal incomplete text and prevents active content or remote resources in imports and edits", () => {
    const copy = convertStatement({
      format: "html",
      data: '<p>First <em>word</em><img src="https://invalid.example/img" alt="diagram"><script>hiddenCode()</script><form><input value="private"></form><p>Unclosed fragment',
    });
    expect(copy.markdown).toContain("Unclosed fragment");
    expect(copy.original).toContain("diagram");
    expect(copy.original).not.toMatch(/hiddenCode|private|invalid.example/);
    const html = renderToStaticMarkup(
      <StatementMarkdown
        source={
          copy.markdown +
          '\n\n<script>anything()</script>\n\n![remote](https://invalid.example/i) [link](https://invalid.example/a) <iframe src="x"></iframe>'
        }
      />,
    );
    expect(html).toContain("<em>word</em>");
    expect(html).not.toMatch(
      /<img|<script|<iframe|href=|src=|invalid\.example/,
    );
  });
  it("keeps complex fragments as editable literal text without retaining attributes", () => {
    const copy = convertStatement({
      format: "html",
      data:
        '<div data-private="discard">'.repeat(90) + "Ω" + "</div>".repeat(90),
    });
    expect(copy.fallback).toBe(true);
    expect(copy.markdown).toContain("Ω");
    expect(copy.original).not.toContain("discard");
  });
});

it("recovers annotated math, keeps unannotated MathML structure and retains code fences", () => {
  const rich = convertStatement({
    format: "html",
    data: '<p><math display="block"><semantics><mfrac><mi>a</mi><mi>b</mi></mfrac><annotation encoding="application/x-tex">a/b</annotation></semantics></math></p><p><math><msup><mi>x</mi><mn>2</mn></msup></math></p>',
  });
  expect(rich.markdown).toContain("$$\na/b\n$$");
  expect(rich.markdown).toContain("<msup><mi>x</mi><mn>2</mn></msup>");
  expect(rich.partial).toBe(true);
  const plain = convertStatement({
    format: "text",
    data: "A. Steps\n2. First\n3. Second\n\n~~~\n  a * b\n\n~~~",
  });
  expect(plain.markdown).toContain("2. First");
  expect(plain.markdown).toContain("  a * b\n\n");
});
