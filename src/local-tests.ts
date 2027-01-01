import type { Entry } from "./practice";
import type { Sample } from "./statement-conversion";

export type Mode = "Exact" | "Lines" | "Tokens";
export type LocalCase = {
  id: string;
  name: string;
  input: string;
  expected?: string;
  actual?: string;
  savedExpected?: string;
  sample?: boolean;
};

export function personalCases(entry: Entry): LocalCase[] {
  if (entry.localCases) return [...entry.localCases];
  const { input, expected, actual } = entry;
  if (input === undefined && expected === undefined && actual === undefined)
    return [];
  return [{ id: "legacy", name: "", input: input ?? "", expected, actual }];
}

export function sampleCases(samples: Sample[], revision: number): LocalCase[] {
  return samples.map(({ input, output }, i) => ({
    id: `sample-${revision}-${i}`,
    sample: true,
    name: "",
    input,
    expected: output,
  }));
}

export type Stage = {
  kind: "result";
  index: number;
  status: string;
  ms: number;
  output: string;
  error: string;
};
export type Progress =
  | { kind: "job"; id: number }
  | { kind: "start"; index: number }
  | Stage
  | { kind: "done"; status: string };
export type Snapshot = { source: string; config: string; mode: Mode };
export type Recorded = Snapshot & { test: LocalCase; stage: Stage };
export function sameRun(result: Recorded, test: LocalCase, now: Snapshot) {
  return (
    result.test.id === test.id &&
    result.test.input === test.input &&
    result.source === now.source &&
    result.config === now.config
  );
}

export function normalizeOutput(text: string, mode: Mode) {
  if (mode === "Lines") return text.replace(/\r\n/g, "\n").replace(/\n$/, "");
  if (mode === "Tokens") return (text.match(/\S+/gu) ?? []).join(" ");
  return text;
}

export function compareOutput(
  expected: string | undefined,
  output: string,
  mode: Mode,
) {
  if (expected === undefined) return "Unchecked";
  return normalizeOutput(expected, mode) === normalizeOutput(output, mode)
    ? "Matched"
    : "Mismatch";
}

export function resultLabel(result: Recorded, test: LocalCase, now: Snapshot) {
  if (
    !sameRun(result, test, now) ||
    result.test.expected !== test.expected ||
    result.mode !== now.mode
  )
    return "Outdated";
  if (result.stage.status !== "exit 0") return result.stage.status;
  return compareOutput(test.expected, result.stage.output, result.mode);
}

export function lastFailed(result?: Recorded) {
  return !!result && retryable(resultLabel(result, result.test, result));
}

export function retryable(label: string) {
  return (
    label === "Mismatch" ||
    label === "timeout" ||
    label === "output limit" ||
    label === "invalid UTF-8" ||
    label.startsWith("exit ")
  );
}

// Locations refer to the displayed comparison text, with code points counted once.
export function difference(expected: string, actual: string, mode: Mode) {
  const left = normalizeOutput(expected, mode),
    right = normalizeOutput(actual, mode);
  if (left === right) return;
  let index = 0,
    line = 1,
    column = 1,
    token = 1;
  while (
    index < left.length &&
    left.codePointAt(index) === right.codePointAt(index)
  ) {
    if (left[index] === "\n") {
      line++;
      column = 1;
    } else column++;
    if (left[index] === " ") token++;
    index += left.codePointAt(index)! > 65535 ? 2 : 1;
  }
  if (
    mode === "Tokens" &&
    ((left[index] === " " && index === right.length) ||
      (right[index] === " " && index === left.length))
  )
    token++;
  return { left, right, index, line, column, token };
}

const bytes = (value: string) => new TextEncoder().encode(value).length;
export function checkSuite(request: { inputs: string[]; source: string }) {
  if (!request.inputs.length || request.inputs.length > 20)
    return "Select a single case or reduce the suite to 20 cases.";
  const length = bytes(request.source);
  const index = request.inputs.findIndex(
    (input) => bytes(input) + length > 65536,
  );
  if (index >= 0) return { index };
  if (bytes(JSON.stringify(request)) > 512 * 1024)
    return "Suite request exceeds 512 KiB. Run fewer cases.";
}
