// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Catalog } from "./catalog";
import { keyOf, summarize, type Journal } from "./practice";
import type { Problem, Snapshot } from "./state";

const problems: Problem[] = [
  {
    contestId: 1000,
    index: "A",
    name: "Alpha Warmup",
    rating: 800,
    tags: ["implementation", "math"],
  },
  {
    contestId: 1500,
    index: "B",
    name: "Beta Paths",
    rating: 1400,
    tags: ["dp", "graphs"],
  },
  {
    contestId: 1800,
    index: "C",
    name: "Gamma Trees",
    rating: 1800,
    tags: ["dp", "trees", "graphs", "greedy", "dfs and similar"],
  },
  {
    contestId: 2100,
    index: "D",
    name: "Delta Flow",
    rating: 2200,
    tags: ["flows", "graphs"],
  },
  {
    contestId: 2200,
    index: "E",
    name: "Epsilon Mystery",
    rating: null,
    tags: ["constructive algorithms"],
  },
];

function makeStats() {
  const snapshot: Snapshot = {
    profile: null,
    profile_at: null,
    catalog_at: null,
    history_at: null,
    history_complete: true,
    problems,
    total: problems.length,
    submissions: [
      {
        observed: 1,
        submission: {
          id: 1,
          problem: problems[0],
          creationTimeSeconds: 1000,
          programmingLanguage: "Python 3",
          verdict: "OK",
          testset: "TESTS",
        },
      },
      {
        observed: 2,
        submission: {
          id: 2,
          problem: problems[1],
          creationTimeSeconds: 2000,
          programmingLanguage: "Python 3",
          verdict: "WRONG_ANSWER",
          testset: "TESTS",
        },
      },
    ],
  };
  return summarize(snapshot, 0);
}

const journal: Journal = {
  [keyOf(problems[2])]: {
    problem: problems[2],
    draft: "print(1)",
    revision: true,
  },
  [keyOf(problems[3])]: {
    problem: problems[3],
    bookmark: true,
    mark: "Independent",
  },
};

const topics = [
  "implementation",
  "math",
  "dp",
  "graphs",
  "trees",
  "greedy",
  "dfs and similar",
  "flows",
  "constructive algorithms",
];

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  container.remove();
});

function renderCatalog(list = problems) {
  const open = vi.fn();
  const save = vi.fn(() => true);
  act(() => {
    root.render(
      <Catalog
        list={list}
        stats={makeStats()}
        journal={journal}
        save={save}
        open={open}
        topics={topics}
      />,
    );
  });
  return { open, save };
}

function rowIds() {
  return [...container.querySelectorAll("tbody .catalog-problem-btn code")].map(
    (el) => el.textContent,
  );
}

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )?.set;
  act(() => {
    setter?.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

function setSelectValue(select: HTMLSelectElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLSelectElement.prototype,
    "value",
  )?.set;
  act(() => {
    setter?.call(select, value);
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

it("searches by ID, title, and tags with clear button", () => {
  renderCatalog();
  const search = container.querySelector<HTMLInputElement>("#search")!;
  expect(rowIds()).toHaveLength(5);

  setInputValue(search, "1800");
  expect(rowIds()).toEqual(["1800C"]);

  setInputValue(search, "flows delta");
  expect(rowIds()).toEqual(["2100D"]);

  const clearBtn = container.querySelector<HTMLButtonElement>(
    'button[aria-label="Clear search"]',
  )!;
  act(() => clearBtn.click());
  expect(rowIds()).toHaveLength(5);
});

it("filters with multi-select tags, AND/OR toggle, popover search, and row chips", () => {
  renderCatalog();
  const trigger = container.querySelector<HTMLButtonElement>(
    ".catalog-tag-trigger",
  )!;
  act(() => trigger.click());

  const tagSearch = container.querySelector<HTMLInputElement>(
    'input[aria-label="Search topics"]',
  )!;
  setInputValue(tagSearch, "dp");
  const options = [...container.querySelectorAll<HTMLButtonElement>(".catalog-tag-option")];
  expect(options).toHaveLength(1);
  expect(options[0].textContent).toContain("dp");
  expect(options[0].textContent).toContain("2");

  act(() => options[0].click());
  expect(rowIds()).toEqual(["1500B", "1800C"]);

  setInputValue(tagSearch, "flows");
  const flowsOption = container.querySelector<HTMLButtonElement>(".catalog-tag-option")!;
  act(() => flowsOption.click());
  // AND mode: no problem has both dp and flows
  expect(container.querySelector(".catalog-empty")).not.toBeNull();

  const orBtn = [...container.querySelectorAll<HTMLButtonElement>(".catalog-mode-toggle button")].find(
    (b) => b.textContent === "OR",
  )!;
  act(() => orBtn.click());
  expect(rowIds()).toEqual(["1500B", "1800C", "2100D"]);

  const clearAll = [...container.querySelectorAll<HTMLButtonElement>(".catalog-active-tags button")].find(
    (b) => b.textContent === "Clear all",
  )!;
  act(() => clearAll.click());
  expect(rowIds()).toHaveLength(5);
});

it("filters by rating presets, min/max bounds, and extended statuses", () => {
  renderCatalog();

  const presetUnrated = [
    ...container.querySelectorAll<HTMLButtonElement>(".catalog-preset"),
  ].find((b) => b.textContent === "Unrated")!;
  act(() => presetUnrated.click());
  expect(rowIds()).toEqual(["2200E"]);

  const presetMid = [
    ...container.querySelectorAll<HTMLButtonElement>(".catalog-preset"),
  ].find((b) => b.textContent === "1200–1600")!;
  act(() => presetMid.click());
  expect(rowIds()).toEqual(["1500B"]);

  const minInput = container.querySelector<HTMLInputElement>(
    'input[aria-label="Minimum rating"]',
  )!;
  const maxInput = container.querySelector<HTMLInputElement>(
    'input[aria-label="Maximum rating"]',
  )!;
  setInputValue(minInput, "1500");
  setInputValue(maxInput, "2300");
  expect(rowIds()).toEqual(["1800C", "2100D"]);

  setInputValue(minInput, "");
  setInputValue(maxInput, "");

  const statusSelect = container.querySelector<HTMLSelectElement>(
    'select[aria-label="Status"]',
  )!;
  setSelectValue(statusSelect, "Attempted");
  expect(rowIds()).toEqual(["1500B"]);

  setSelectValue(statusSelect, "Has draft");
  expect(rowIds()).toEqual(["1800C"]);

  setSelectValue(statusSelect, "Solved");
  expect(rowIds()).toEqual(["1000A"]);
});

it("sorts via dropdown and column headers", () => {
  renderCatalog();
  const sortSelect = container.querySelector<HTMLSelectElement>(
    'select[aria-label="Sort by"]',
  )!;
  setSelectValue(sortSelect, "rating");
  // Unrated stays at the end
  expect(rowIds()).toEqual(["1000A", "1500B", "1800C", "2100D", "2200E"]);

  const dirBtn = container.querySelector<HTMLButtonElement>(
    ".catalog-sort-dir",
  )!;
  act(() => dirBtn.click());
  expect(rowIds()).toEqual(["2100D", "1800C", "1500B", "1000A", "2200E"]);

  const tagHeaderBtn = [...container.querySelectorAll<HTMLButtonElement>("thead .catalog-sort-header")].find(
    (b) => b.textContent?.includes("Topics"),
  )!;
  act(() => tagHeaderBtn.click());
  expect(rowIds()[0]).toBe("1800C");
});

it("supports ArrowDown navigation from search to first problem row", () => {
  renderCatalog();
  const search = container.querySelector<HTMLInputElement>("#search")!;
  search.focus();
  act(() => {
    search.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
    );
  });
  expect(document.activeElement?.textContent).toContain("1000A");
});
