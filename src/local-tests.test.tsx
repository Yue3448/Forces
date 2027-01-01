// @vitest-environment jsdom
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, afterEach } from "vitest";
import {
  checkSuite,
  compareOutput,
  lastFailed,
  difference,
  personalCases,
  resultLabel,
  retryable,
  sameRun,
  type Progress,
  type Recorded,
} from "./local-tests";
import { TestPanel } from "./test-panel";
import { resolveRuntime } from "./code-language";
import { defaults } from "./integrations";
import type { Entry } from "./practice";

const invoke = vi.hoisted(() => vi.fn());
vi.mock("@tauri-apps/api/core", () => ({
  invoke,
  Channel: class {
    constructor(public onmessage: (event: Progress) => void) {}
  },
}));
const entry: Entry = {
  problem: { contestId: 1, index: "A", name: "Synthetic", rating: null },
  draft: "print(input())",
};
const one = { id: "a", name: "One", input: "1", expected: "1" };
const record: Recorded = {
  test: one,
  source: "original",
  config: "python3",
  mode: "Exact",
  stage: {
    kind: "result",
    index: 0,
    status: "exit 0",
    ms: 15,
    output: "1",
    error: "",
  },
};
describe("local comparison", () => {
  it("distinguishes empty, unset and whitespace", () => {
    expect(compareOutput(undefined, "", "Exact")).toBe("Unchecked");
    expect(compareOutput("", "", "Exact")).toBe("Matched");
    expect(compareOutput("12", "12\n", "Exact")).toBe("Mismatch");
    expect(compareOutput("12", "12\r\n", "Lines")).toBe("Matched");
    expect(compareOutput("12 ", "12\n", "Lines")).toBe("Mismatch");
    expect(compareOutput("12", "12\n\n", "Lines")).toBe("Mismatch");
    expect(compareOutput("1 2", "1\t\n2", "Tokens")).toBe("Matched");
    expect(compareOutput("01", "1", "Tokens")).toBe("Mismatch");
    expect(difference("😀\n😀a", "😀\n😀b", "Exact")).toMatchObject({
      line: 2,
      column: 2,
    });
    expect(difference("1 2", "1 3", "Tokens")?.token).toBe(2);
  });
  it("keeps legacy fields including explicit empty output", () => {
    const test = { input: "", expected: "", actual: "paste" };
    expect(personalCases({ ...entry, ...test })[0]).toMatchObject(test);
    expect(personalCases({ ...entry, ...test, localCases: [] })).toEqual([]);
  });
  it("invalidates old snapshots and skips failed executions", () => {
    expect(resultLabel(record, one, record)).toBe("Matched");
    expect(resultLabel(record, { ...one, expected: "0" }, record)).toBe(
      "Outdated",
    );
    expect(resultLabel(record, one, { ...record, mode: "Tokens" })).toBe(
      "Outdated",
    );
    expect(lastFailed(record)).toBe(false);
    expect(lastFailed({ ...record, test: { ...one, expected: "0" } })).toBe(
      true,
    );
    expect(sameRun(record, { ...one, id: "b" }, record)).toBe(false);
    expect(sameRun(record, one, { ...record, config: "pypy3" })).toBe(false);
    expect(sameRun(record, one, { ...record, source: "new" })).toBe(false);
    expect(
      resultLabel(
        { ...record, stage: { ...record.stage, status: "exit 1" } },
        one,
        record,
      ),
    ).toBe("exit 1");
    expect(
      [
        "Mismatch",
        "timeout",
        "exit 1",
        "Matched",
        "Unchecked",
        "Outdated",
        "cancelled",
      ].filter(retryable),
    ).toEqual(["Mismatch", "timeout", "exit 1"]);
  });
  it("validates the encoded byte budget of each case and request", () => {
    expect(
      checkSuite({ source: "x", inputs: ["a", "я".repeat(32768)] }),
    ).toEqual({ index: 1 });
    expect(checkSuite({ source: "x", inputs: Array(21).fill("") })).toMatch(
      /20/,
    );
    expect(
      checkSuite({ source: "x", inputs: Array(10).fill("a".repeat(60000)) }),
    ).toMatch(/512/);
  });
});

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;
let cleanup: (() => void) | undefined;
afterEach(() => {
  cleanup?.();
  cleanup = undefined;
  invoke.mockReset();
});
function mount(target = false) {
  const el = document.createElement("div");
  document.body.appendChild(el);
  const root = createRoot(el);
  let latest = entry;
  function Harness() {
    const [e, set] = useState(entry);
    latest = e;
    return (
      <TestPanel
        panel={{ current: null }}
        entry={e}
        prefs={defaults}
        info={{ file: "sample", language: "Python" }}
        goTo={{ current: () => {} }}
        runtime={
          target
            ? resolveRuntime("cpp", "gnu-cpp17", "17")
            : resolveRuntime("python", "python3", "17")
        }
        samples={[
          { input: "1", output: "1" },
          { input: "2", output: "2" },
        ]}
        revision={1}
        save={(patch) => {
          set({ ...e, ...patch });
          return true;
        }}
      />
    );
  }
  act(() => root.render(<Harness />));
  cleanup = () => {
    act(() => root.unmount());
    el.remove();
  };
  const button = (name: string) =>
    Array.from(el.querySelectorAll("button")).find(
      (b) => b.textContent === name,
    )!;
  return { el, button, entry: () => latest };
}
it("runs a suite, retries just the mismatch, and rechecks without execution", async () => {
  const { el, button } = mount();
  const final = [
    record.stage,
    { ...record.stage, index: 1, output: "2\n" },
    { kind: "done", status: "finished" },
  ];
  invoke
    .mockResolvedValueOnce(final)
    .mockResolvedValueOnce([{ ...record.stage, output: "2\n" }, final[2]]);
  await act(async () => button("Run all").click());
  expect(invoke.mock.calls[0][1].request.inputs).toEqual(["1", "2"]);
  expect(el.textContent).toContain("1 matched · 1 failed");
  act(() =>
    el.querySelectorAll<HTMLButtonElement>(".case-list button")[1].click(),
  );
  expect(el.textContent).toContain("First difference at line 1, column 2");
  await act(async () => button("Retry failed").click());
  expect(invoke.mock.calls[1][1].request.inputs).toEqual(["2"]);
  const select = el.querySelector("select")!;
  act(() => {
    select.value = "Lines";
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(el.textContent).toContain("Outdated");
  act(() => button("Compare again").click());
  expect(
    el.querySelector(".case-list button[aria-pressed=true]")?.textContent,
  ).toContain("Matched");
  expect(invoke).toHaveBeenCalledTimes(2);
});
it("copies imported samples without running target-only languages", () => {
  const { el, button, entry } = mount(true);
  expect(button("Run all").disabled).toBe(true);
  expect(button("Run selected").disabled).toBe(true);
  expect(el.querySelector("textarea")?.readOnly).toBe(true);
  act(() => button("Duplicate").click());
  expect(entry().localCases?.[0]).toMatchObject({ input: "1", expected: "1" });
  expect(el.querySelector("textarea")?.readOnly).toBe(false);
  expect(invoke).not.toHaveBeenCalled();
});
it("stops by job ID, keeps completed results and ignores late messages", async () => {
  const { el, button } = mount();
  let end!: (e: Progress[]) => void;
  invoke
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          end = resolve;
        }),
    )
    .mockResolvedValue(true);
  act(() => button("Run all").click());
  const receive = invoke.mock.calls[0][1].progress.onmessage;
  act(() => {
    receive({ kind: "job", id: 9 });
    receive(record.stage);
    receive({ kind: "start", index: 1 });
  });
  act(() => button("Stop").click());
  expect(invoke.mock.calls[1][1].request).toEqual({ action: "cancel", id: 9 });
  await act(async () => end([{ kind: "done", status: "cancelled" }]));
  act(() => receive({ ...record.stage, index: 1 }));
  expect(el.textContent).toContain("Skipped");
  expect(el.textContent).toContain("1 matched");
});
