import { useInterfaceText, useInterfaceLocale } from "./i18n";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileCode2,
  FilterX,
  RotateCcw,
  Search,
  Tag,
  X,
} from "lucide-react";
import { keyOf, type Journal, type Stats } from "./practice";
import { problemId, type Problem } from "./state";
import { Star, type Save } from "./workspace";
import "./catalog.css";

type SortKey = "default" | "rating" | "id" | "title" | "status" | "tags";
type SortDir = "asc" | "desc";
type TagMode = "and" | "or";

type RatingPreset = {
  id: string;
  label: string;
  min?: string;
  max?: string;
  unrated?: boolean;
};

const RATING_PRESETS: RatingPreset[] = [
  { id: "lte1200", label: "≤1200", min: "", max: "1200" },
  { id: "1200-1600", label: "1200–1600", min: "1200", max: "1600" },
  { id: "1600-2000", label: "1600–2000", min: "1600", max: "2000" },
  { id: "gte2000", label: "2000+", min: "2000", max: "" },
  { id: "unrated", label: "Unrated", unrated: true },
];

const PAGE_SIZES = [25, 50, 100] as const;

const STATUS_OPTIONS = [
  "Solved",
  "Attempted",
  "No observed solve",
  "Has draft",
  "Bookmarked",
  "Revision",
  "Independent",
  "Assisted",
] as const;

const DEFAULT_SORT_DIR: Record<Exclude<SortKey, "default">, SortDir> = {
  rating: "asc",
  id: "desc",
  title: "asc",
  status: "desc",
  tags: "desc",
};

const MAX_INLINE_TAGS = 4;

function ratingBand(rating: number | null) {
  if (rating == null) return "unrated";
  if (rating < 1200) return "entry";
  if (rating < 1400) return "green";
  if (rating < 1600) return "blue";
  if (rating < 1900) return "iris";
  if (rating < 2400) return "gold";
  return "red";
}

function parseBound(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

function statusRank(k: string, stats: Stats) {
  if (stats.solved.has(k)) return 2;
  if (stats.attempts.has(k)) return 1;
  return 0;
}

function SortIcon({
  active,
  dir,
}: {
  active: boolean;
  dir: SortDir;
}) {
  if (!active) return <ArrowUpDown aria-hidden="true" />;
  return dir === "asc" ? (
    <ArrowUp aria-hidden="true" />
  ) : (
    <ArrowDown aria-hidden="true" />
  );
}

export function Catalog({
  list,
  stats,
  journal,
  save,
  open,
  topics,
}: {
  list: Problem[];
  stats: Stats;
  journal: Journal;
  save: Save;
  open: (p: Problem) => void;
  topics: string[];
}) {
  const tr = useInterfaceText();
  const locale = useInterfaceLocale();
  const tagPopoverId = useId();
  const ratingListId = useId();
  const searchRef = useRef<HTMLInputElement>(null);
  const tagPickerRef = useRef<HTMLDivElement>(null);
  const tagSearchRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [tagMode, setTagMode] = useState<TagMode>("and");
  const [tagOpen, setTagOpen] = useState(false);
  const [tagQuery, setTagQuery] = useState("");
  const [expandedRows, setExpandedRows] = useState<Set<string>>(() => new Set());
  const [status, setStatus] = useState("");
  const [ratingMin, setRatingMin] = useState("");
  const [ratingMax, setRatingMax] = useState("");
  const [unratedOnly, setUnratedOnly] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>("default");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [pageSize, setPageSize] = useState<number>(50);
  const [page, setPage] = useState(0);

  useEffect(() => {
    if (!tagOpen) return;
    tagSearchRef.current?.focus();
    function handlePointerDown(ev: MouseEvent) {
      if (
        tagPickerRef.current &&
        !tagPickerRef.current.contains(ev.target as Node)
      ) {
        setTagOpen(false);
      }
    }
    function handleKeyDown(ev: KeyboardEvent) {
      if (ev.key === "Escape") {
        setTagOpen(false);
      }
    }
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [tagOpen]);

  const { tagOptions, tagCounts } = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of topics) counts.set(t, 0);
    for (const p of list) {
      if (!p.tags) continue;
      for (const t of p.tags) {
        counts.set(t, (counts.get(t) ?? 0) + 1);
      }
    }
    const sorted = [...counts.entries()].sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      return a[0].localeCompare(b[0]);
    });
    return { tagOptions: sorted, tagCounts: counts };
  }, [list, topics]);

  const distinctRatings = useMemo(() => {
    const values = new Set<number>();
    for (const p of list) {
      if (p.rating != null) values.add(p.rating);
    }
    return [...values].sort((a, b) => a - b);
  }, [list]);

  const selectedTagSet = useMemo(() => new Set(selectedTags), [selectedTags]);

  const filteredTagOptions = useMemo(() => {
    const needle = tagQuery.trim().toLowerCase();
    if (!needle) return tagOptions;
    return tagOptions.filter(([name]) => name.toLowerCase().includes(needle));
  }, [tagOptions, tagQuery]);

  const rows = useMemo(() => {
    const tokens = query
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    const minVal = unratedOnly ? null : parseBound(ratingMin);
    const maxVal = unratedOnly ? null : parseBound(ratingMax);

    const filtered = list.filter((p) => {
      const k = keyOf(p);
      const e = journal[k];

      if (tokens.length > 0) {
        const haystack = (
          problemId(p) +
          " " +
          p.name +
          " " +
          (p.tags?.join(" ") ?? "")
        ).toLowerCase();
        if (!tokens.every((tok) => haystack.includes(tok))) return false;
      }

      if (selectedTags.length > 0) {
        const tags = p.tags ?? [];
        const match =
          tagMode === "and"
            ? selectedTags.every((t) => tags.includes(t))
            : selectedTags.some((t) => tags.includes(t));
        if (!match) return false;
      }

      if (unratedOnly) {
        if (p.rating != null) return false;
      } else if (minVal !== null || maxVal !== null) {
        if (p.rating == null) return false;
        if (minVal !== null && p.rating < minVal) return false;
        if (maxVal !== null && p.rating > maxVal) return false;
      }

      if (status) {
        if (status === "Solved" && !stats.solved.has(k)) return false;
        if (status === "Attempted" && (stats.solved.has(k) || !stats.attempts.has(k)))
          return false;
        if (status === "No observed solve" && stats.solved.has(k)) return false;
        if (status === "Has draft" && !e?.draft?.trim()) return false;
        if (status === "Bookmarked" && !e?.bookmark) return false;
        if (status === "Revision" && !e?.revision) return false;
        if (
          (status === "Independent" || status === "Assisted") &&
          e?.mark !== status
        )
          return false;
      }

      return true;
    });

    if (sortKey === "default") return filtered;

    const factor = sortDir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      if (sortKey === "rating") {
        if (a.rating == null && b.rating == null) return 0;
        if (a.rating == null) return 1;
        if (b.rating == null) return -1;
        return (a.rating - b.rating) * factor;
      }
      if (sortKey === "id") {
        const ca = a.contestId ?? -1;
        const cb = b.contestId ?? -1;
        if (ca !== cb) return (ca - cb) * factor;
        return a.index.localeCompare(b.index, undefined, { numeric: true }) * factor;
      }
      if (sortKey === "title") {
        return (
          a.name.localeCompare(b.name, locale, { sensitivity: "base" }) * factor
        );
      }
      if (sortKey === "status") {
        return (
          (statusRank(keyOf(a), stats) - statusRank(keyOf(b), stats)) * factor
        );
      }
      if (sortKey === "tags") {
        return ((a.tags?.length ?? 0) - (b.tags?.length ?? 0)) * factor;
      }
      return 0;
    });
  }, [
    list,
    journal,
    stats,
    query,
    selectedTags,
    tagMode,
    unratedOnly,
    ratingMin,
    ratingMax,
    status,
    sortKey,
    sortDir,
    locale,
  ]);

  const last = Math.max(0, Math.ceil(rows.length / pageSize) - 1);
  const current = Math.min(page, last);
  const pageStart = current * pageSize;
  const pageEnd = Math.min(pageStart + pageSize, rows.length);
  const visibleRows = rows.slice(pageStart, pageEnd);

  const hasFilters =
    Boolean(query.trim()) ||
    selectedTags.length > 0 ||
    Boolean(status) ||
    unratedOnly ||
    Boolean(ratingMin.trim()) ||
    Boolean(ratingMax.trim());

  function toggleTag(tag: string) {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
    setPage(0);
  }

  function clearAll() {
    setQuery("");
    setSelectedTags([]);
    setTagQuery("");
    setStatus("");
    setRatingMin("");
    setRatingMax("");
    setUnratedOnly(false);
    setPage(0);
  }

  function isPresetActive(preset: RatingPreset) {
    if (preset.unrated) return unratedOnly;
    return (
      !unratedOnly &&
      ratingMin === (preset.min ?? "") &&
      ratingMax === (preset.max ?? "")
    );
  }

  function togglePreset(preset: RatingPreset) {
    if (isPresetActive(preset)) {
      setUnratedOnly(false);
      setRatingMin("");
      setRatingMax("");
    } else if (preset.unrated) {
      setUnratedOnly(true);
      setRatingMin("");
      setRatingMax("");
    } else {
      setUnratedOnly(false);
      setRatingMin(preset.min ?? "");
      setRatingMax(preset.max ?? "");
    }
    setPage(0);
  }

  function handleSortHeader(key: Exclude<SortKey, "default">) {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(DEFAULT_SORT_DIR[key]);
    }
    setPage(0);
  }

  function ariaSort(key: Exclude<SortKey, "default">) {
    if (sortKey !== key) return "none" as const;
    return sortDir === "asc"
      ? ("ascending" as const)
      : ("descending" as const);
  }

  function toggleExpandedRow(k: string) {
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });
  }

  const pager = (
    <div className="catalog-pager">
      <button
        type="button"
        aria-label={tr("Previous")}
        disabled={!current}
        onClick={() => setPage(current - 1)}
      >
        <ChevronLeft />
      </button>
      <span className="catalog-pager-label">
        {current + 1} / {last + 1}
      </span>
      <button
        type="button"
        aria-label={tr("Next")}
        disabled={current === last}
        onClick={() => setPage(current + 1)}
      >
        <ChevronRight />
      </button>
    </div>
  );

  return (
    <div className="catalog">
      <div className="catalog-toolbar">
        <div className="catalog-toolbar-main">
          <label className="catalog-search">
            <Search aria-hidden="true" />
            <input
              ref={searchRef}
              id="search"
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" || e.key === "Enter") {
                  e.preventDefault();
                  document
                    .querySelector<HTMLButtonElement>(".catalog tbody .link")
                    ?.focus();
                } else if (e.key === "Escape" && query) {
                  e.preventDefault();
                  setQuery("");
                  setPage(0);
                }
              }}
              aria-label={tr("Search problems")}
              placeholder={tr("Search by ID, title, or tag…")}
              value={query}
              onChange={(ev) => {
                setQuery(ev.target.value);
                setPage(0);
              }}
            />
            {query ? (
              <button
                type="button"
                className="catalog-search-clear"
                aria-label={tr("Clear search")}
                onClick={() => {
                  setQuery("");
                  setPage(0);
                  searchRef.current?.focus();
                }}
              >
                <X />
              </button>
            ) : (
              <kbd>/</kbd>
            )}
          </label>

          <div className="catalog-controls">
            <div className="catalog-tag-picker" ref={tagPickerRef}>
              <button
                type="button"
                className="catalog-tag-trigger"
                aria-expanded={tagOpen}
                aria-controls={tagPopoverId}
                data-has-selection={selectedTags.length > 0 ? "true" : undefined}
                onClick={() => setTagOpen((prev) => !prev)}
              >
                <Tag aria-hidden="true" />
                <span>{tr("Topics")}</span>
                {selectedTags.length > 0 && (
                  <span className="catalog-count-badge">
                    {selectedTags.length}
                  </span>
                )}
                <ChevronDown aria-hidden="true" />
              </button>

              {tagOpen && (
                <div
                  id={tagPopoverId}
                  className="catalog-tag-popover"
                  role="dialog"
                  aria-label={tr("Filter by topics")}
                >
                  <div className="catalog-tag-popover-head">
                    <span className="catalog-tag-popover-title">
                      {tr("Topics")}
                    </span>
                    <div
                      className="catalog-mode-toggle"
                      role="group"
                      aria-label={tr("Tag match mode")}
                    >
                      <button
                        type="button"
                        aria-pressed={tagMode === "and"}
                        title={tr("Match all selected tags")}
                        onClick={() => {
                          setTagMode("and");
                          setPage(0);
                        }}
                      >
                        {tr("AND")}
                      </button>
                      <button
                        type="button"
                        aria-pressed={tagMode === "or"}
                        title={tr("Match any selected tag")}
                        onClick={() => {
                          setTagMode("or");
                          setPage(0);
                        }}
                      >
                        {tr("OR")}
                      </button>
                    </div>
                  </div>

                  <label className="catalog-tag-search">
                    <Search aria-hidden="true" />
                    <input
                      ref={tagSearchRef}
                      type="text"
                      value={tagQuery}
                      aria-label={tr("Search topics")}
                      placeholder={tr("Filter topics…")}
                      onChange={(ev) => setTagQuery(ev.target.value)}
                    />
                    {tagQuery && (
                      <button
                        type="button"
                        className="catalog-search-clear"
                        aria-label={tr("Clear topic search")}
                        onClick={() => {
                          setTagQuery("");
                          tagSearchRef.current?.focus();
                        }}
                      >
                        <X />
                      </button>
                    )}
                  </label>

                  <div className="catalog-tag-list">
                    {filteredTagOptions.length === 0 ? (
                      <div className="catalog-tag-empty">
                        {tr("No topics match your search.")}
                      </div>
                    ) : (
                      filteredTagOptions.map(([name, count]) => {
                        const active = selectedTagSet.has(name);
                        return (
                          <button
                            key={name}
                            type="button"
                            className="catalog-tag-option"
                            aria-pressed={active}
                            onClick={() => toggleTag(name)}
                          >
                            <span className="catalog-tag-option-label">
                              <span className="catalog-tag-check" aria-hidden="true">
                                {active && <Check />}
                              </span>
                              <span>{name}</span>
                            </span>
                            <span className="catalog-tag-count">
                              {count.toLocaleString(locale)}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>

                  <div className="catalog-tag-popover-foot">
                    <span>
                      {selectedTags.length > 0
                        ? tr("{count} selected", {
                            count: selectedTags.length,
                          })
                        : tr("{count} topics", {
                            count: tagOptions.length,
                          })}
                    </span>
                    {selectedTags.length > 0 && (
                      <button
                        type="button"
                        className="catalog-text-btn"
                        onClick={() => {
                          setSelectedTags([]);
                          setPage(0);
                        }}
                      >
                        {tr("Clear topics")}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            <select
              className="catalog-select"
              aria-label={tr("Status")}
              value={status}
              onChange={(ev) => {
                setStatus(ev.target.value);
                setPage(0);
              }}
            >
              <option value="">{tr("All states")}</option>
              {STATUS_OPTIONS.map((t) => (
                <option key={t} value={t}>
                  {tr(t)}
                </option>
              ))}
            </select>

            <div className="catalog-sort-group">
              <select
                className="catalog-select"
                aria-label={tr("Sort by")}
                value={sortKey}
                onChange={(ev) => {
                  const next = ev.target.value as SortKey;
                  setSortKey(next);
                  if (next !== "default") {
                    setSortDir(DEFAULT_SORT_DIR[next]);
                  }
                  setPage(0);
                }}
              >
                <option value="default">{tr("Default order")}</option>
                <option value="rating">{tr("Rating")}</option>
                <option value="id">{tr("ID / Contest")}</option>
                <option value="title">{tr("Title")}</option>
                <option value="status">{tr("Status")}</option>
                <option value="tags">{tr("Tag count")}</option>
              </select>
              {sortKey !== "default" && (
                <button
                  type="button"
                  className="catalog-sort-dir"
                  aria-label={tr(
                    sortDir === "asc"
                      ? "Sort descending"
                      : "Sort ascending",
                  )}
                  title={tr(sortDir === "asc" ? "Ascending" : "Descending")}
                  onClick={() => {
                    setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
                    setPage(0);
                  }}
                >
                  {sortDir === "asc" ? <ArrowUp /> : <ArrowDown />}
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="catalog-toolbar-secondary">
          <div className="catalog-rating-bar">
            <span className="catalog-rating-label">{tr("Rating")}</span>
            <div className="catalog-rating-inputs">
              <input
                type="number"
                step={100}
                min={0}
                max={4000}
                list={ratingListId}
                aria-label={tr("Minimum rating")}
                placeholder={tr("Min")}
                value={ratingMin}
                onChange={(ev) => {
                  setUnratedOnly(false);
                  setRatingMin(ev.target.value);
                  setPage(0);
                }}
              />
              <span className="catalog-rating-sep" aria-hidden="true">
                –
              </span>
              <input
                type="number"
                step={100}
                min={0}
                max={4000}
                list={ratingListId}
                aria-label={tr("Maximum rating")}
                placeholder={tr("Max")}
                value={ratingMax}
                onChange={(ev) => {
                  setUnratedOnly(false);
                  setRatingMax(ev.target.value);
                  setPage(0);
                }}
              />
              <datalist id={ratingListId}>
                {distinctRatings.map((r) => (
                  <option key={r} value={r} />
                ))}
              </datalist>
            </div>
            <div
              className="catalog-presets"
              role="group"
              aria-label={tr("Rating presets")}
            >
              {RATING_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className="catalog-preset"
                  aria-pressed={isPresetActive(preset)}
                  onClick={() => togglePreset(preset)}
                >
                  {preset.unrated ? tr(preset.label) : preset.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            className="catalog-clear-btn"
            disabled={!hasFilters}
            onClick={clearAll}
          >
            <RotateCcw aria-hidden="true" />
            {tr("Clear")}
          </button>
        </div>

        {selectedTags.length > 0 && (
          <div className="catalog-active-tags" aria-label={tr("Active topics")}>
            {selectedTags.length > 1 && (
              <button
                type="button"
                className="catalog-match-pill"
                title={tr("Toggle AND / OR matching")}
                onClick={() => {
                  setTagMode((prev) => (prev === "and" ? "or" : "and"));
                  setPage(0);
                }}
              >
                {tr(tagMode === "and" ? "Match: AND" : "Match: OR")}
              </button>
            )}
            {selectedTags.map((tag) => (
              <button
                key={tag}
                type="button"
                className="catalog-active-chip"
                aria-label={tr("Remove topic {topic}", { topic: tag })}
                onClick={() => toggleTag(tag)}
              >
                <span>{tag}</span>
                <X aria-hidden="true" />
              </button>
            ))}
            <button
              type="button"
              className="catalog-text-btn"
              onClick={() => {
                setSelectedTags([]);
                setPage(0);
              }}
            >
              {tr("Clear all")}
            </button>
          </div>
        )}
      </div>

      <div className="catalog-meta-bar">
        <small className="catalog-summary">
          {rows.length > 0
            ? tr(
                "Showing {from}–{to} of {count} problems · ↑ ↓ navigate · Enter to open",
                {
                  from: (pageStart + 1).toLocaleString(locale),
                  to: pageEnd.toLocaleString(locale),
                  count: rows.length.toLocaleString(locale),
                },
              )
            : tr("{count} problems · ↑ ↓ navigate · Enter to open", {
                count: rows.length.toLocaleString(locale),
              })}
        </small>
        <div className="catalog-pagination">
          <label className="catalog-page-size">
            <span>{tr("Per page")}</span>
            <select
              aria-label={tr("Problems per page")}
              value={pageSize}
              onChange={(ev) => {
                setPageSize(Number(ev.target.value));
                setPage(0);
              }}
            >
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
          {pager}
        </div>
      </div>

      {!rows.length ? (
        <div className="catalog-empty">
          <div className="catalog-empty-icon" aria-hidden="true">
            <FilterX />
          </div>
          <h3>
            {tr(
              list.length ? "No matching problems" : "No problems here yet.",
            )}
          </h3>
          <p>
            {tr(
              list.length
                ? "Try loosening your search, rating range, status, or topic filters."
                : "Refresh the catalog or bookmark a problem to see it here.",
            )}
          </p>
          {list.length > 0 && hasFilters && (
            <button type="button" className="primary" onClick={clearAll}>
              {tr("Clear all filters")}
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="catalog-table-wrap">
            <table
              className="catalog-table"
              onKeyDown={(ev) => {
                if (!["ArrowUp", "ArrowDown"].includes(ev.key)) return;
                const target = ev.target as HTMLElement;
                if (!target.classList.contains("link")) return;
                ev.preventDefault();
                const buttons = [
                  ...ev.currentTarget.querySelectorAll<HTMLButtonElement>(
                    "tbody .link",
                  ),
                ];
                const idx = buttons.indexOf(target as HTMLButtonElement);
                if (ev.key === "ArrowUp" && idx === 0) {
                  searchRef.current?.focus();
                  return;
                }
                buttons[idx + (ev.key === "ArrowUp" ? -1 : 1)]?.focus();
              }}
            >
              <thead>
                <tr>
                  <th>{tr("Save")}</th>
                  <th
                    aria-sort={
                      sortKey === "id" || sortKey === "title"
                        ? ariaSort(sortKey)
                        : "none"
                    }
                  >
                    <div className="catalog-th-problem">
                      <button
                        type="button"
                        className="catalog-sort-header"
                        data-active={sortKey === "id"}
                        onClick={() => handleSortHeader("id")}
                      >
                        {tr("Problem")}
                        <SortIcon active={sortKey === "id"} dir={sortDir} />
                      </button>
                      <button
                        type="button"
                        className="catalog-sort-header catalog-sort-sub"
                        data-active={sortKey === "title"}
                        onClick={() => handleSortHeader("title")}
                      >
                        {tr("Title")}
                        <SortIcon active={sortKey === "title"} dir={sortDir} />
                      </button>
                    </div>
                  </th>
                  <th aria-sort={ariaSort("tags")}>
                    <button
                      type="button"
                      className="catalog-sort-header"
                      data-active={sortKey === "tags"}
                      onClick={() => handleSortHeader("tags")}
                    >
                      {tr("Topics")}
                      <SortIcon active={sortKey === "tags"} dir={sortDir} />
                    </button>
                  </th>
                  <th aria-sort={ariaSort("rating")}>
                    <button
                      type="button"
                      className="catalog-sort-header"
                      data-active={sortKey === "rating"}
                      onClick={() => handleSortHeader("rating")}
                    >
                      {tr("Rating")}
                      <SortIcon active={sortKey === "rating"} dir={sortDir} />
                    </button>
                  </th>
                  <th aria-sort={ariaSort("status")}>
                    <button
                      type="button"
                      className="catalog-sort-header"
                      data-active={sortKey === "status"}
                      onClick={() => handleSortHeader("status")}
                    >
                      {tr("Observed")}
                      <SortIcon active={sortKey === "status"} dir={sortDir} />
                    </button>
                  </th>
                  <th>{tr("Local")}</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((p) => {
                  const k = keyOf(p);
                  const entry = journal[k] ?? { problem: p };
                  const tags = p.tags ?? [];
                  const expanded = expandedRows.has(k);
                  const shownTags = expanded
                    ? tags
                    : tags.slice(0, MAX_INLINE_TAGS);
                  const hiddenCount = tags.length - shownTags.length;
                  const solved = stats.solved.has(k);
                  const attempted = !solved && stats.attempts.has(k);
                  const hasDraft = Boolean(entry.draft?.trim());

                  return (
                    <tr key={k}>
                      <td>
                        <Star entry={entry} save={save} />
                      </td>
                      <td>
                        <button
                          type="button"
                          className="link catalog-problem-btn"
                          onClick={() => open(p)}
                        >
                          <code>{problemId(p)}</code>
                          <span className="catalog-problem-name">{p.name}</span>
                        </button>
                      </td>
                      <td>
                        {tags.length > 0 ? (
                          <div className="catalog-row-tags" title={tags.join(", ")}>
                            {shownTags.map((t) => (
                              <button
                                key={t}
                                type="button"
                                className="catalog-chip"
                                aria-pressed={selectedTagSet.has(t)}
                                title={
                                  tagCounts.has(t)
                                    ? tr("Filter by {topic} ({count})", {
                                        topic: t,
                                        count: tagCounts.get(t) ?? 0,
                                      })
                                    : t
                                }
                                onClick={() => toggleTag(t)}
                              >
                                {t}
                              </button>
                            ))}
                            {hiddenCount > 0 && (
                              <button
                                type="button"
                                className="catalog-chip-more"
                                aria-label={tr("Show {count} more topics", {
                                  count: hiddenCount,
                                })}
                                title={tags.slice(MAX_INLINE_TAGS).join(", ")}
                                onClick={() => toggleExpandedRow(k)}
                              >
                                +{hiddenCount}
                              </button>
                            )}
                            {expanded && tags.length > MAX_INLINE_TAGS && (
                              <button
                                type="button"
                                className="catalog-chip-more"
                                onClick={() => toggleExpandedRow(k)}
                              >
                                {tr("Less")}
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="catalog-muted">—</span>
                        )}
                      </td>
                      <td>
                        <span
                          className="catalog-rating-badge"
                          data-band={ratingBand(p.rating)}
                        >
                          {p.rating ?? "—"}
                        </span>
                      </td>
                      <td>
                        {solved ? (
                          <span
                            className="catalog-status-badge"
                            data-tone="solved"
                          >
                            <Check aria-hidden="true" />
                            {tr("Solved")}
                          </span>
                        ) : attempted ? (
                          <span
                            className="catalog-status-badge"
                            data-tone="attempted"
                          >
                            {tr("Attempted")}
                          </span>
                        ) : (
                          <span className="catalog-muted">—</span>
                        )}
                      </td>
                      <td>
                        <div className="catalog-local-badges">
                          {entry.mark && (
                            <span
                              className="catalog-local-badge"
                              data-tone={
                                entry.mark === "Independent" ? "green" : "blue"
                              }
                            >
                              {tr(entry.mark)}
                            </span>
                          )}
                          {entry.revision && (
                            <span
                              className="catalog-local-badge"
                              data-tone="gold"
                            >
                              {tr("Revision")}
                            </span>
                          )}
                          {hasDraft && (
                            <span
                              className="catalog-local-badge"
                              data-tone="accent"
                              title={tr("Has local draft")}
                            >
                              <FileCode2 aria-hidden="true" />
                              {tr("Draft")}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {last > 0 && (
            <div className="catalog-meta-bar">
              <small className="catalog-summary">
                {tr("Page {current} of {total}", {
                  current: current + 1,
                  total: last + 1,
                })}
              </small>
              {pager}
            </div>
          )}
        </>
      )}
    </div>
  );
}
