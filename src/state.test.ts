import { expect, test } from "vitest";
import {
  failure,
  message,
  problemId,
  mergeStartup,
  type Snapshot,
} from "./state";
test("keeps the complete problem index", () => {
  expect(
    problemId({ contestId: 123, index: "A2", name: "Example", rating: null }),
  ).toBe("123A2");
});
test("never echoes unknown errors", () => {
  expect(message("arbitrary server text")).toBe("Unable to load Forces data.");
  expect(message("Offline")).toContain("connection");
});

test("uses only known sync diagnostics and reports missing history separately", () => {
  const Sync = {
    method: "user.status",
    status: 429,
    cause: "Throttled",
    attempts: 1,
    elapsed_ms: 330,
    proxy_env: true,
    comment: "private",
  };
  const error = failure({ Sync }, { profile_at: 1, history_at: null });
  expect(error.text).toContain("No cached history");
  expect(error.text).toContain("limiting");
  expect(error.detail).toContain("HTTP 429");
  expect(error.detail).not.toContain("private");
  expect(failure({ Sync }, { history_at: 2 }).text).toContain("cache kept");
  expect(failure({ Sync: { ...Sync, method: "private" } }).detail).toBe("");
  expect(
    failure({ Sync: { ...Sync, cause: "private", status: "private" } }).text,
  ).not.toContain("private");
});

test("startup merges new IDs and revised verdicts without replacing older observations", () => {
  const submission = (id: number, verdict: string) => ({
    id,
    verdict,
    problem: { contestId: 1, index: "A", name: "Sample", rating: null },
    creationTimeSeconds: id,
    programmingLanguage: "Example",
    testset: "TESTS",
  });
  const cache: Snapshot = {
    profile: { handle: "Example", rating: null, rank: null, maxRating: null },
    problems: [],
    total: 0,
    profile_at: 1,
    catalog_at: 2,
    history_at: 3,
    history_complete: true,
    submissions: [
      { submission: submission(2, "TESTING"), observed: 3 },
      { submission: submission(1, "OK"), observed: 3 },
    ],
  };
  const update = {
    rows: [submission(3, "WRONG_ANSWER"), submission(2, "OK")],
    observed: 4,
    full: false,
  };
  const next = mergeStartup(cache, update);
  expect(
    next.submissions.map((r) => [
      r.submission.id,
      r.submission.verdict,
      r.observed,
    ]),
  ).toEqual([
    [3, "WRONG_ANSWER", 4],
    [2, "OK", 4],
    [1, "OK", 3],
  ]);
  expect(next.history_at).toBe(3);
  expect(mergeStartup(next, update)).toEqual(next);
  expect(
    mergeStartup({ ...cache, history_complete: false }, update)
      .history_complete,
  ).toBe(false);
});
