import { expect, test } from "vitest";
import { message, problemId } from "./state";
test("keeps the complete problem index", () => {
  expect(
    problemId({ contestId: 123, index: "A2", name: "Example", rating: null }),
  ).toBe("123A2");
});
test("never echoes unknown errors", () => {
  expect(message("arbitrary server text")).toBe("Unable to load Forces data.");
  expect(message("Offline")).toContain("connection");
});
