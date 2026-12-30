import { expect, test } from "vitest";
import { failure, message, problemId } from "./state";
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
