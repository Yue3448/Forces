import { useInterfaceText, useInterfaceLocale } from "./i18n";
import { useState } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { keyOf, type Journal, type Stats } from "./practice";
import { problemId, type Problem } from "./state";
import { Star, type Save } from "./workspace";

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
  const [query, search] = useState(""),
    [topic, tag] = useState(""),
    [status, filter] = useState(""),
    [rating, rate] = useState(""),
    [page, move] = useState(0);
  const rows = list.filter((p) => {
    const k = keyOf(p),
      e = journal[k];
    return (
      (!query ||
        (problemId(p) + " " + p.name)
          .toLowerCase()
          .includes(query.trim().toLowerCase())) &&
      (!topic || p.tags?.includes(topic)) &&
      (!rating || String(p.rating ?? "Unrated") === rating) &&
      (!status ||
        (status === "Solved"
          ? stats.solved.has(k)
          : status === "No observed solve"
            ? !stats.solved.has(k)
            : status === "Bookmarked"
              ? e?.bookmark
              : status === "Revision"
                ? e?.revision
                : e?.mark === status))
    );
  });
  const last = Math.max(0, Math.ceil(rows.length / 50) - 1),
    current = Math.min(page, last);
  return (
    <>
      <div className="row filters" onChange={() => move(0)}>
        <label className="search">
          <Search />
          <input
            id="search"
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" || e.key === "Enter") {
                e.preventDefault();
                document
                  .querySelector<HTMLButtonElement>("tbody .link")
                  ?.focus();
              }
            }}
            aria-label={tr("Search problems")}
            placeholder={tr("Search by ID or title…")}
            value={query}
            onChange={(ev) => search(ev.target.value)}
          />
          <kbd>/</kbd>
        </label>
        <select
          aria-label={tr("Topic")}
          value={topic}
          onChange={(ev) => tag(ev.target.value)}
        >
          <option value="">{tr("All topics")}</option>
          {topics.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select
          aria-label={tr("Rating")}
          value={rating}
          onChange={(ev) => rate(ev.target.value)}
        >
          <option value="">{tr("All ratings")}</option>
          {[...new Set(list.map((p) => p.rating ?? "Unrated"))]
            .sort((a, b) =>
              a === "Unrated" ? 1 : b === "Unrated" ? -1 : a - b,
            )
            .map((r) => (
              <option key={r} value={r}>
                {typeof r === "string" ? tr(r) : r}
              </option>
            ))}
        </select>
        <select
          aria-label={tr("Status")}
          value={status}
          onChange={(ev) => filter(ev.target.value)}
        >
          <option value="">{tr("All states")}</option>
          {[
            "Solved",
            "No observed solve",
            "Bookmarked",
            "Revision",
            "Independent",
            "Assisted",
          ].map((t) => (
            <option key={t} value={t}>
              {tr(t)}
            </option>
          ))}
        </select>
        <button
          onClick={() => {
            search("");
            tag("");
            rate("");
            filter("");
            move(0);
          }}
        >
          {tr("Clear")}
        </button>
      </div>
      <div className="line">
        <small>
          {tr("{count} problems · ↑ ↓ navigate · Enter to open", {
            count: rows.length.toLocaleString(locale),
          })}
        </small>
        <div className="row">
          <button
            aria-label={tr("Previous")}
            disabled={!current}
            onClick={() => move(current - 1)}
          >
            <ChevronLeft />
          </button>
          {current + 1} / {last + 1}
          <button
            aria-label={tr("Next")}
            disabled={current === last}
            onClick={() => move(current + 1)}
          >
            <ChevronRight />
          </button>
        </div>
      </div>
      {!rows.length ? (
        <p>
          {tr(
            list.length
              ? "No matching problems. Clear filters to broaden your search."
              : "No problems here yet.",
          )}
        </p>
      ) : (
        <table
          onKeyDown={(ev) => {
            if (!["ArrowUp", "ArrowDown"].includes(ev.key)) return;
            ev.preventDefault();
            const buttons = [
              ...ev.currentTarget.querySelectorAll<HTMLButtonElement>(".link"),
            ];
            buttons[
              buttons.indexOf(ev.target as HTMLButtonElement) +
                (ev.key === "ArrowUp" ? -1 : 1)
            ]?.focus();
          }}
        >
          <thead>
            <tr>
              <th>{tr("Save")}</th>
              <th>{tr("Problem")}</th>
              <th>{tr("Topics")}</th>
              <th>{tr("Rating")}</th>
              <th>{tr("Observed")}</th>
              <th>{tr("Local")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(current * 50, current * 50 + 50).map((p) => {
              const k = keyOf(p),
                entry = journal[k] ?? { problem: p };
              return (
                <tr key={k}>
                  <td>
                    <Star entry={entry} save={save} />
                  </td>
                  <td>
                    <button className="link" onClick={() => open(p)}>
                      <code>{problemId(p)}</code>
                      {p.name}
                    </button>
                  </td>
                  <td className="tags" title={p.tags?.join(", ")}>
                    {p.tags?.join(", ") || "—"}
                  </td>
                  <td>
                    <span className="rating">{p.rating ?? "—"}</span>
                  </td>
                  <td>
                    {stats.solved.has(k) ? (
                      <span className="good">{tr("Solved")}</span>
                    ) : stats.attempts.has(k) ? (
                      tr("Attempted")
                    ) : (
                      "—"
                    )}
                  </td>
                  <td>
                    {entry.mark && tr(entry.mark)}{" "}
                    {entry.revision && tr("Revision")}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </>
  );
}
