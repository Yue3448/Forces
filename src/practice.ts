import { useState } from "react";
import type { Problem, Snapshot, Submission } from "./state";

export const keyOf = (p: Problem) =>
  JSON.stringify([p.contestId, p.index, p.contestId == null ? p.name : null]);
export type Entry = {
  problem: Problem;
  bookmark?: boolean;
  revision?: boolean;
  mark?: string;
  notes?: string;
  draft?: string;
  localCases?: import("./local-tests").LocalCase[];
  comparison?: import("./local-tests").Mode;
  input?: string;
  language?: import("./integrations").Language;
  targetLanguage?: import("./code-language").CodeLanguageId;
  runtime?: import("./code-language").RuntimeProfileId;
  expected?: string;
  actual?: string;
};
export type Journal = Record<string, Entry>;
// Read old journals without rewriting storage until the next journal save.
export function migrateStatements(
  journal: Record<string, Entry & { statement?: string }>,
): Journal {
  return Object.fromEntries(
    Object.entries(journal).map(([key, { statement, ...entry }]) => {
      if (statement) {
        entry.notes = entry.notes
          ? entry.notes + "\n\n--- Previous statement text ---\n" + statement
          : statement;
      }
      return [key, entry];
    }),
  );
}

export function useStored<T>(
  key: string,
  fallback: T,
  restore: (value: T) => T = (value) => value,
) {
  const [record, set] = useState(() => {
    try {
      return {
        value: restore(
          (JSON.parse(
            localStorage.getItem("forces.4." + key) ?? "null",
          ) as T) ?? fallback,
        ),
        error: false,
      };
    } catch {
      return { value: fallback, error: true };
    }
  });
  function save(value: T) {
    try {
      localStorage.setItem("forces.4." + key, JSON.stringify(value));
      set({ value, error: false });
      return true;
    } catch {
      set({ value, error: true });
      return false;
    }
  }
  return [record.value, save, record.error] as const;
}
export const accepted = (s: Submission) =>
  s.verdict === "OK" && s.testset === "TESTS";
export const day = (date: Date) =>
  Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
export function counts(items: string[]) {
  const map = new Map<string, number>();
  for (const item of items) map.set(item, (map.get(item) ?? 0) + 1);
  return [...map.entries()].sort((a, b) => b[1] - a[1]);
}
export function summarize(data: Snapshot, today: number) {
  const days = new Map<number, number>(),
    solved = new Map<string, Problem>(),
    attempts = new Map<string, Problem>();
  const catalog = new Map(data.problems.map((p) => [keyOf(p), p]));
  const weeks = Array<number>(6).fill(0);
  const rows = data.submissions.map((r) => r.submission);
  const topics: string[] = [];
  let judged = 0,
    ok = 0;
  for (const s of [...rows].reverse()) {
    const k = keyOf(s.problem),
      p = catalog.get(k) ?? s.problem;
    const d = day(new Date(s.creationTimeSeconds * 1000));
    days.set(d, (days.get(d) ?? 0) + 1);
    attempts.set(k, p);
    topics.push(...(s.problem.tags?.length ? s.problem.tags : (p.tags ?? [])));
    if (
      s.testset === "TESTS" &&
      s.verdict &&
      !["TESTING", "SKIPPED"].includes(s.verdict)
    )
      judged++;
    if (accepted(s)) {
      ok++;
      const i = 5 - Math.floor((today - d) / 7);
      if (!solved.has(k) && i >= 0 && i < 6) weeks[i]++;
      solved.set(k, s.problem.rating == null ? p : s.problem);
    }
  }
  let streak = 0;
  while (days.has(today - streak)) streak++;
  const difficulties = counts(
    [...solved.values()].map((p) =>
      p.rating == null ? "Unrated" : String(p.rating),
    ),
  ).sort(([a], [b]) => parseInt(a) - parseInt(b));
  const volume = (offset: number) =>
    Array.from(
      { length: 7 },
      (_, i) => days.get(today - i - offset) ?? 0,
    ).reduce((a, b) => a + b, 0);
  return {
    today,
    days,
    solved,
    attempts,
    topics: counts(topics),
    difficulties,
    streak,
    ok,
    judged,
    volume,
    weeks,
    verdicts: counts(
      rows.map((s) => (s.verdict ?? "Unknown") + " · " + s.testset),
    ),
  };
}
export type Stats = ReturnType<typeof summarize>;
