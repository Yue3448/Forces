import { useState } from "react";
import { codeforcesLanguage } from "./integrations";
import {
  problemId,
  type Problem,
  type Snapshot,
  type Submission,
} from "./state";
import { accepted, type Stats } from "./practice";
export const date = (t: number | null) =>
  t ? new Date(t).toLocaleString() : "Never";
export function Verdict({ s }: { s: Submission }) {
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
        ? "Accepted"
        : (s.verdict?.replaceAll("_", " ") ?? "Pending or unknown")}{" "}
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
  const [page, setPage] = useState(0);
  const size = 50;
  const pages = Math.ceil(data.submissions.length / size);
  const current = Math.min(page, pages - 1);
  if (!data.submissions.length)
    return (
      <p>
        {data.history_at
          ? "No visible submissions."
          : "Track or refresh a handle to load history."}
      </p>
    );
  return (
    <>
      {!short && pages > 1 && (
        <div className="row">
          <button disabled={!current} onClick={() => setPage(0)}>
            Newest
          </button>
          <button disabled={!current} onClick={() => setPage(current - 1)}>
            Previous
          </button>
          <span>
            Page {current + 1} of {pages}
          </span>
          <button
            disabled={current === pages - 1}
            onClick={() => setPage(current + 1)}
          >
            Next
          </button>
          <button
            disabled={current === pages - 1}
            onClick={() => setPage(pages - 1)}
          >
            Oldest
          </button>
        </div>
      )}
      <table>
        <thead>
          <tr>
            {!short && <th>Submission</th>}
            <th>Problem</th>
            <th>Codeforces verdict</th>
            {short && <th>Date</th>}
          </tr>
        </thead>
        <tbody>
          {data.submissions
            .slice(short ? 0 : current * size, short ? 5 : (current + 1) * size)
            .map(({ submission: s, observed }) => (
              <tr key={s.id}>
                {!short && (
                  <td>
                    #{s.id}
                    <p>{date(s.creationTimeSeconds * 1000)}</p>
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
                  {!short && <p>Seen {date(observed)}</p>}
                </td>
                {short && (
                  <td>
                    <small>
                      {new Date(
                        s.creationTimeSeconds * 1000,
                      ).toLocaleDateString(undefined, {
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
    </>
  );
}
export function Bars({ rows }: { rows: [string, number][] }) {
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
    <p>No matching observations.</p>
  );
}
export function Activity({ stats: s }: { stats: Stats }) {
  const end = s.today + 6 - new Date(s.today * 86400000).getUTCDay();
  return (
    <>
      <div className="line">
        <h2>Activity</h2>
        <small>26 weeks</small>
      </div>
      <div className="heat">
        <div className="axis">
          Mon
          <br />
          Wed
          <br />
          Fri
        </div>
        <div
          className="grid"
          role="img"
          aria-label="Daily submissions, oldest week first"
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
                  n +
                  " observed"
                }
                data-level={Math.min(4, n)}
                style={{ visibility: d > s.today ? "hidden" : "visible" }}
              />
            );
          })}
        </div>
      </div>
      <div className="line">
        <small>Submissions per day</small>
        <div className="legend">
          0
          {[0, 1, 2, 3, 4].map((n) => (
            <i key={n} data-level={n} />
          ))}
          4+
        </div>
      </div>
      <details>
        <summary>Daily counts</summary>
        {[...s.days].map(([d, n]) => (
          <p key={d}>
            {new Date(d * 86400000).toISOString().slice(0, 10)} · {n}
          </p>
        ))}
      </details>
    </>
  );
}
export function Analytics({ stats: s }: { stats: Stats }) {
  return (
    <div className="columns equal">
      <section>
        <h2>Problems solved · rolling weeks</h2>
        <Bars
          rows={s.weeks.map((n, i) => [
            i === 5
              ? "Last 7 days"
              : (5 - i) * 7 + 6 + "–" + (5 - i) * 7 + " days ago",
            n,
          ])}
        />
        <p>First observed acceptance per problem across cached history.</p>
      </section>
      <section>
        <h2>Submission trends</h2>
        <div className="metrics">
          <div>
            <strong>{s.volume(0)}</strong>Last 7 days
          </div>
          <div>
            <strong>{s.volume(7)}</strong>Previous 7
          </div>
          <div>
            <strong>
              {s.judged ? Math.round((s.ok / s.judged) * 100) + "%" : "—"}
            </strong>
            Acceptance
          </div>
        </div>
        <p>
          {s.ok} accepted / {s.judged} TESTS submissions with a verdict,
          excluding TESTING and SKIPPED. Includes repeat attempts and all
          participation modes.
        </p>
      </section>
      <section>
        <h2>Solved by difficulty</h2>
        <Bars rows={s.difficulties} />
      </section>
      <section>
        <h2>Submissions by topic</h2>
        <Bars rows={s.topics} />
        <p>
          One count per tag per attempt. Refresh the catalog and account if tags
          are missing.
        </p>
      </section>
      <section>
        <h2>Verdicts by test set</h2>
        <Bars rows={s.verdicts} />
      </section>
      <section>
        <Activity stats={s} />
      </section>
    </div>
  );
}
