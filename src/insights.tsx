import { translator, useInterfaceText, useInterfaceLocale } from "./i18n";
import { useState } from "react";
import { codeforcesLanguage } from "./integrations";
import {
  problemId,
  type Problem,
  type Snapshot,
  type Submission,
} from "./state";
import { accepted, type Stats } from "./practice";
import type { InterfaceLocale } from "./languages";
export const date = (t: number | null, locale: InterfaceLocale) =>
  t ? new Date(t).toLocaleString(locale) : translator(locale)("Never");
export function Verdict({ s }: { s: Submission }) {
  const tr = useInterfaceText();
  return (
    <span
      className={
        accepted(s)
          ? "good"
          : !s.verdict || s.verdict === "TESTING" || s.verdict === "OK"
            ? "gold"
            : "bad"
      }
    >
      {accepted(s)
        ? tr("Accepted")
        : (s.verdict?.replaceAll("_", " ") ?? tr("Pending or unknown"))}{" "}
      <small>· {s.testset}</small>
    </span>
  );
}
export function History({
  data,
  open,
  short = false,
}: {
  data: Snapshot;
  open: (p: Problem) => void;
  short?: boolean;
}) {
  const tr = useInterfaceText();
  const locale = useInterfaceLocale();
  const [page, setPage] = useState(0);
  const size = 50;
  const pages = Math.ceil(data.submissions.length / size);
  const current = Math.min(page, pages - 1);
  if (!data.submissions.length)
    return (
      <p>
        {tr(
          data.history_at
            ? "No visible submissions."
            : "Track or refresh a handle to load history.",
        )}
      </p>
    );
  return (
    <>
      {!short && pages > 1 && (
        <div className="line pagination-bar">
          <div className="row">
            <button disabled={!current} onClick={() => setPage(0)}>
              {tr("Newest")}
            </button>
            <button disabled={!current} onClick={() => setPage(current - 1)}>
              {tr("Previous")}
            </button>
          </div>
          <span className="page-pill">
            {tr("Page")} {current + 1} {tr("of")} {pages}
          </span>
          <div className="row">
            <button
              disabled={current === pages - 1}
              onClick={() => setPage(current + 1)}
            >
              {tr("Next")}
            </button>
            <button
              disabled={current === pages - 1}
              onClick={() => setPage(pages - 1)}
            >
              {tr("Oldest")}
            </button>
          </div>
        </div>
      )}
      <div className={short ? "table-wrap table-inline" : "table-wrap"}>
        <table>
          <thead>
            <tr>
              {!short && <th>{tr("Submission")}</th>}
              <th>{tr("Problem")}</th>
              <th>{tr("Codeforces verdict")}</th>
              {short && <th>{tr("Date")}</th>}
            </tr>
          </thead>
          <tbody>
            {data.submissions
              .slice(short ? 0 : current * size, short ? 5 : (current + 1) * size)
              .map(({ submission: s, observed }) => (
                <tr key={s.id}>
                  {!short && (
                    <td className="submission-id">
                      <code>#{s.id}</code>
                      <p>{date(s.creationTimeSeconds * 1000, locale)}</p>
                    </td>
                  )}
                  <td>
                    <button className="link" onClick={() => open(s.problem)}>
                      <code>{problemId(s.problem)}</code>
                      {s.problem.name}
                    </button>
                    {!short && (
                      <p>
                        {s.programmingLanguage}
                        {codeforcesLanguage(s.programmingLanguage) === "Kotlin"
                          ? " · .kt"
                          : codeforcesLanguage(s.programmingLanguage) === "Python"
                            ? " · .py"
                            : ""}
                      </p>
                    )}
                  </td>
                  <td>
                    <Verdict s={s} />
                    {!short && (
                      <p>
                        {tr("Seen")} {date(observed, locale)}
                      </p>
                    )}
                  </td>
                  {short && (
                    <td>
                      <small className="date-cell">
                        {new Date(
                          s.creationTimeSeconds * 1000,
                        ).toLocaleDateString(locale, {
                          month: "short",
                          day: "numeric",
                        })}
                      </small>
                    </td>
                  )}
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
export function Bars({ rows }: { rows: [string, number][] }) {
  const tr = useInterfaceText();
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return rows.length ? (
    <div className="bars">
      {rows.map(([label, n]) => (
        <div key={label}>
          <span>{label}</span>
          <div className="track">
            <div style={{ width: (n / max) * 100 + "%" }} />
          </div>
          <b>{n}</b>
        </div>
      ))}
    </div>
  ) : (
    <p>{tr("No matching observations.")}</p>
  );
}
export function Activity({ stats: s }: { stats: Stats }) {
  const tr = useInterfaceText();
  const end = s.today + 6 - new Date(s.today * 86400000).getUTCDay();
  return (
    <>
      <div className="line">
        <h2>{tr("Activity")}</h2>
        <small>{tr("26 weeks")}</small>
      </div>
      <div className="heat">
        <div className="axis">
          {tr("Mon")}
          <br />
          {tr("Wed")}
          <br />
          {tr("Fri")}
        </div>
        <div
          className="grid"
          role="img"
          aria-label={tr("Daily submissions, oldest week first")}
        >
          {Array.from({ length: 182 }, (_, i) => {
            const d = end - 181 + i,
              n = s.days.get(d) ?? 0;
            return (
              <i
                key={d}
                title={
                  new Date(d * 86400000).toISOString().slice(0, 10) +
                  " · " +
                  tr("{count} observed", { count: n })
                }
                data-level={Math.min(4, n)}
                style={{ visibility: d > s.today ? "hidden" : "visible" }}
              />
            );
          })}
        </div>
      </div>
      <div className="line">
        <small>{tr("Submissions per day")}</small>
        <div className="legend">
          0
          {[0, 1, 2, 3, 4].map((n) => (
            <i key={n} data-level={n} />
          ))}
          4+
        </div>
      </div>
      <details className="daily-counts">
        <summary>{tr("Daily counts")}</summary>
        <div className="daily-list">
          {[...s.days].map(([d, n]) => (
            <p key={d}>
              <code>{new Date(d * 86400000).toISOString().slice(0, 10)}</code>
              <b>{n}</b>
            </p>
          ))}
        </div>
      </details>
    </>
  );
}
export function Analytics({ stats: s }: { stats: Stats }) {
  const tr = useInterfaceText();
  return (
    <div className="columns equal">
      <section>
        <h2>{tr("Problems solved · rolling weeks")}</h2>
        <Bars
          rows={s.weeks.map((n, i) => [
            i === 5
              ? tr("Last 7 days")
              : tr("{range} days ago", {
                  range: (5 - i) * 7 + 6 + "–" + (5 - i) * 7,
                }),
            n,
          ])}
        />
        <p>
          {tr("First observed acceptance per problem across cached history.")}
        </p>
      </section>
      <section>
        <h2>{tr("Submission trends")}</h2>
        <div className="metrics analytics-metrics">
          <div>
            <strong>{s.volume(0)}</strong>
            {tr("Last 7 days")}
          </div>
          <div>
            <strong>{s.volume(7)}</strong>
            {tr("Previous 7")}
          </div>
          <div>
            <strong>
              {s.judged ? Math.round((s.ok / s.judged) * 100) + "%" : "—"}
            </strong>
            {tr("Acceptance")}
          </div>
        </div>
        <p>
          {s.ok} {tr("accepted /")} {s.judged}{" "}
          {tr(
            "TESTS submissions with a verdict, excluding TESTING and SKIPPED. Includes repeat attempts and all participation modes.",
          )}
        </p>
      </section>
      <section>
        <h2>{tr("Solved by difficulty")}</h2>
        <Bars rows={s.difficulties} />
      </section>
      <section>
        <h2>{tr("Submissions by topic")}</h2>
        <Bars rows={s.topics} />
        <p>
          {tr(
            "One count per tag per attempt. Refresh the catalog and account if tags are missing.",
          )}
        </p>
      </section>
      <section>
        <h2>{tr("Verdicts by test set")}</h2>
        <Bars rows={s.verdicts} />
      </section>
      <section>
        <Activity stats={s} />
      </section>
    </div>
  );
}
