import { test, expect } from "vitest";
import { summarize, day, keyOf } from "./practice";
import type { Snapshot, Submission } from "./state";
const now = new Date(2026, 1, 16, 12);
const problem = { contestId: 123, index: "A", name: "Sample", rating: 1000 };
function observation(
  id: number,
  ago: number,
  verdict: string | null,
  testset = "TESTS",
) {
  const submission: Submission = {
    id,
    problem,
    creationTimeSeconds: new Date(2026, 1, 16 - ago, 12).getTime() / 1000,
    verdict,
    testset,
    programmingLanguage: "Example",
  };
  return { submission, observed: now.getTime() };
}
function stats(...submissions: Snapshot["submissions"]) {
  return summarize(
    {
      submissions,
      problems: [{ ...problem, tags: ["math"] }],
      total: 1,
      profile: null,
      profile_at: null,
      history_at: null,
      history_complete: false,
      catalog_at: null,
    },
    day(now),
  );
}
test("pretests, pending and skipped are not judged solves", () => {
  const s = stats(
    observation(4, 0, "OK", "PRETESTS"),
    observation(3, 0, null),
    observation(2, 0, "TESTING"),
    observation(1, 1, "SKIPPED"),
  );
  expect([s.judged, s.ok, s.solved.size]).toEqual([0, 0, 0]);
  expect(s.streak).toBe(2);
});
test("repeat accepts count toward acceptance but only first solve appears in trends", () => {
  const s = stats(
    observation(3, 0, "OK"),
    observation(2, 2, "WRONG_ANSWER"),
    observation(1, 7, "OK"),
  );
  expect([
    s.ok,
    s.judged,
    s.solved.size,
    s.streak,
    s.volume(0),
    s.volume(7),
  ]).toEqual([2, 3, 1, 1, 2, 1]);
  expect(s.weeks).toEqual([0, 0, 0, 0, 1, 0]);
  expect(s.topics).toEqual([["math", 3]]);
  expect(s.difficulties).toEqual([["1000", 1]]);
});
test("empty sample and ambiguous display IDs", () => {
  expect(stats().streak).toBe(0);
  expect(keyOf(problem)).not.toBe(
    keyOf({ ...problem, contestId: 12, index: "3A" }),
  );
});

test("older solves count across pages and prevent repeat accepts from inflating recent trends", () => {
  const oldest = observation(1, 400, "OK");
  const other = observation(2, 300, "OK");
  other.submission.problem = { ...problem, index: "B" };
  const s = stats(
    ...Array.from({ length: 50 }, (_, i) => observation(52 - i, 0, "OK")),
    other,
    oldest,
  );
  expect([s.ok, s.judged, s.solved.size, s.days.size]).toEqual([52, 52, 2, 3]);
  expect(s.weeks).toEqual([0, 0, 0, 0, 0, 0]);
  expect(s.topics).toEqual([["math", 51]]);
});
