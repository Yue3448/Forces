// @vitest-environment jsdom
import { ClipboardStatement } from "./clipboard-statement";
import { invoke } from "@tauri-apps/api/core";
import { vi, it, expect, afterEach } from "vitest";
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { convertStatement, samplePairs } from "./statement-conversion";
import { StatementMarkdown } from "./statement-markdown";
import { MathReview, suggestions } from "./math-review";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const host = document.createElement("div");
let root: ReturnType<typeof createRoot>;
function mount(data: string, format: "text" | "html" = "text") {
  const copy = convertStatement({ format, data });
  root = createRoot(host);
  act(() => root.render(<StatementMarkdown source={copy.markdown} />));
  return copy;
}
afterEach(() => act(() => root.unmount()));

it("keeps ambiguous bounds literal while inferring indices across lines", () => {
  const data =
    "a1,a2,…,an (1≤ai≤109)\nThen aj and ai.\nArray b contains bi. 1 ≤ bi ≤ 42.\nO(n log n) and 2 × 10⁹.";
  const copy = mount(data);
  expect(copy.original).toBe(data);
  expect(host.querySelectorAll("msub")).toHaveLength(7);
  expect(host.querySelectorAll("msup")).toHaveLength(1);
  expect(host.textContent).toContain("1≤ai≤109");
  expect(suggestions(copy.markdown).map((m) => m.tex)).toEqual([
    "1\\le a_i\\le 10^{9}",
  ]);
  expect(host.querySelector("math")?.textContent).toContain("ldots");
  expect(host.querySelectorAll(".katex")).toHaveLength(7);
});
it("recovers browser span boundaries, nested scripts, CSS keywords and assistive MathML once", () => {
  const data =
    '<p><span>a</span><sub>b<sub>j</sub></sub><span>≤10</span><sup>9</sup> x<span style="vertical-align: sub;">i</span></p><span class="MathJax" aria-label="x_i"><span aria-hidden="true">duplicate</span><math><mfrac><mi>x</mi><msup><mn>10</mn><mn>2</mn></msup></mfrac></math></span>';
  const copy = mount(data, "html");
  expect(host.querySelectorAll("msub msub")).toHaveLength(1);
  expect(host.querySelectorAll("msup")).toHaveLength(2);
  expect(host.querySelectorAll("mfrac")).toHaveLength(1);
  expect(host.querySelectorAll("msub")).toHaveLength(3);
  expect(host.textContent).not.toContain("duplicate");
  expect(convertStatement({ format: "html", data: copy.html! }).markdown).toBe(
    copy.markdown,
  );
});
it("leaves arbitrary offsets, integer prose and similar identifiers alone", () => {
  const copy = mount(
    '<p>Ticket 109. ai aj xi bi team.ai ai2</p><p>10<span style="position:relative; top:-.5em">9</span></p>',
    "html",
  );
  expect(copy.partial).toBe(true);
  expect(host.querySelector("math")).toBeNull();
  expect(suggestions(copy.markdown)).toEqual([]);
});
it("skips samples, programming syntax, fenced and inline code throughout review", () => {
  const copy = mount(
    "x = ai + 1;\n`bi+1`\n~~~cpp\n1≤ai≤109\n~~~\nExamples\nInput\na1,a2,…,an (1≤ai≤109)  \nOutput\nbi+1",
  );
  expect(samplePairs(copy.markdown)).toEqual([
    { input: "a1,a2,…,an (1≤ai≤109)  \n", output: "bi+1" },
  ]);
  expect(suggestions(copy.markdown)).toEqual([]);
  expect(host.querySelector("math")).toBeNull();
});
it("applies a manual correction only at the accepted occurrence", () => {
  const source = "**Keep** bi+1 and bi+1.\n\n`bi+1`";
  function Draft() {
    const [md, set] = useState(source);
    return (
      <>
        <MathReview source={md} apply={set} close={() => {}} />
        <output>{md}</output>
      </>
    );
  }
  root = createRoot(host);
  act(() => root.render(<Draft />));
  const press = (name: string) =>
    act(() =>
      Array.from(host.querySelectorAll("button"))
        .find((b) => b.textContent === name)!
        .click(),
    );
  press("Reject");
  const input = host.querySelector("textarea")!;
  act(() => {
    Object.getOwnPropertyDescriptor(
      HTMLTextAreaElement.prototype,
      "value",
    )!.set!.call(input, "b_i+1");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(host.querySelector("msub")).toBeTruthy();
  press("Accept");
  expect(host.querySelector("output")?.textContent).toBe(
    "**Keep** bi+1 and $b_i+1$.\n\n`bi+1`",
  );
});

it("groups the full HTML sequence and bound without guessing a power", () => {
  const copy = mount(
    '<p>a<sub>1</sub>,a<sub>2</sub>,…,a<sub>n</sub> (1≤a<sub>i</sub>≤10<sup>9</sup>)</p><div class="input">bi+1  </div><div class="output">10⁹</div>',
    "html",
  );
  expect(host.querySelectorAll("math")).toHaveLength(2);
  expect(host.querySelectorAll("msub")).toHaveLength(4);
  expect(host.querySelector("msup")?.textContent).toBe("109");
  expect(suggestions(copy.markdown)).toEqual([]);
  expect(samplePairs(copy.markdown)).toEqual([
    { input: "bi+1  ", output: "10⁹" },
  ]);
});

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
it("saves the reviewed draft without replacing original storage or unrelated edits", async () => {
  HTMLDialogElement.prototype.close = vi.fn();
  const markdown = "**My edits** (1≤ai≤109)\n\n`bi+1`";
  vi.mocked(invoke)
    .mockResolvedValueOnce([
      { markdown, language: "en", original: "old source" },
    ])
    .mockResolvedValueOnce(undefined);
  root = createRoot(host);
  await act(async () =>
    root.render(
      <ClipboardStatement
        problem={{ index: "A", contestId: 1, name: "Fixture", rating: null }}
        scope="guest"
        onTransferTests={() => {}}
      />,
    ),
  );
  for (const name of [
    "Review math formatting",
    "Accept",
    "Preview Markdown",
    "Save",
  ]) {
    await act(async () =>
      Array.from(host.querySelectorAll("button"))
        .find((b) => b.textContent === name)!
        .click(),
    );
  }
  expect(host.querySelector("msup")).toBeTruthy();
  expect(invoke).toHaveBeenLastCalledWith(
    "save_clipboard_statement",
    expect.objectContaining({
      original: null,
      html: null,
      markdown: "**My edits** ($1\\le a_i\\le 10^{9}$)\n\n`bi+1`",
    }),
  );
});

it("offers ASCII bounds without rewriting literal numbers or explicit powers", () => {
  const copy = mount("1 <= n <= 109\n1 ≤ n ≤ 10^12\nThere are 109 records.");
  expect(suggestions(copy.markdown).map((m) => m.original)).toEqual([
    "1 <= n <= 109",
  ]);
  expect(host.querySelector("msup")?.lastElementChild?.textContent).toBe("12");
});
