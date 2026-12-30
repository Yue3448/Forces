import { useState } from "react";
import { createRoot } from "react-dom/client";
import { Button } from "./components/ui/button";
import { problemId, useCache } from "./state";
import "./style.css";

const sections = ["Profile", "Problemset", "Submissions"] as const;
function date(time: number | null) {
  return time ? new Date(time).toLocaleString() : "Never";
}
function App() {
  const { data, busy, error, page, update } = useCache();
  const [section, select] = useState<(typeof sections)[number]>("Profile");
  const profile = data?.profile;
  const [editing, edit] = useState(false);
  const blocked = Boolean(busy);
  return (
    <div className="flex min-h-screen">
      <aside className="w-48 shrink-0 bg-teal-950 text-white flex flex-col gap-10 p-4">
        <h1 className="text-2xl tracking-tight font-bold flex items-center gap-2">
          <span className="text-teal-300">⁄⁄</span> Forces
        </h1>
        <nav className="grid gap-2">
          {sections.map((s) => (
            <button
              key={s}
              onClick={() => select(s)}
              aria-current={section === s ? "page" : undefined}
              className="text-left rounded-md px-3 py-2 hover:bg-teal-900 aria-[current]:bg-teal-800"
            >
              {s}
            </button>
          ))}
        </nav>
        <div className="mt-auto text-xs text-teal-100 leading-5">
          Unofficial Codeforces client
          <br />
          Developed with OpenAI Codex under human direction
        </div>
      </aside>
      <main className="min-w-0 grow px-8 py-9">
        <header className="flex justify-between gap-3 items-center mb-6">
          <h2 className="text-2xl font-semibold">{section}</h2>
          {(section === "Problemset" || profile) && (
            <Button
              disabled={blocked}
              onClick={() =>
                update(
                  section === "Problemset"
                    ? "Catalog"
                    : { Account: profile!.handle },
                )
              }
            >
              {section === "Problemset" ? "Refresh catalog" : "Refresh account"}
            </Button>
          )}
        </header>
        <div role="status" className="mb-4 text-teal-800">
          {busy}
        </div>
        {error && (
          <p role="alert" className="mb-4 text-red-800 bg-red-50 p-3 rounded">
            {error}
          </p>
        )}
        {!data && !busy && (
          <Button onClick={() => update(0)}>Reload cache</Button>
        )}
        {data && section === "Profile" && (
          <>
            {profile && (
              <section>
                <div className="flex items-center justify-between gap-4">
                  <h3 className="text-xl font-semibold break-all">
                    {profile.handle}
                  </h3>
                  <Button variant="outline" onClick={() => edit(!editing)}>
                    {editing ? "Cancel" : "Change handle"}
                  </Button>
                </div>
                <dl className="grid grid-cols-3 gap-3 my-7">
                  {[
                    ["Rank", profile.rank ?? "Unrated"],
                    ["Rating", profile.rating ?? "—"],
                    ["Peak rating", profile.maxRating ?? "—"],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd className="text-lg capitalize font-medium">
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>
                <p>Profile updated · {date(data.profile_at)}</p>
              </section>
            )}
            {(!profile || editing) && (
              <section>
                <h3 className="text-xl font-semibold">Track a public handle</h3>
                <p className="mt-2 mb-6">
                  Load a Codeforces profile and recent submissions. Public data
                  stays on this device for offline browsing. No sign-in
                  required.
                </p>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const name = String(
                      new FormData(e.currentTarget).get("handle"),
                    ).trim();
                    if (name && (await update({ Account: name }))) edit(false);
                  }}
                >
                  <label htmlFor="handle" className="font-medium">
                    Codeforces handle
                  </label>
                  <div className="mt-2 flex gap-2">
                    <input
                      className="min-w-0 grow rounded-md border border-slate-300 px-3"
                      id="handle"
                      name="handle"
                      autoComplete="off"
                      spellCheck={false}
                      required
                      maxLength={64}
                      disabled={blocked}
                    />
                    <Button disabled={blocked}>Track handle</Button>
                  </div>
                </form>
              </section>
            )}
          </>
        )}
        {data && section === "Problemset" && (
          <>
            <p>
              {data.total.toLocaleString()} problems · Updated{" "}
              {date(data.catalog_at)}
            </p>
            {!data.total ? (
              <section>
                Refresh the catalog to download problem metadata.
              </section>
            ) : (
              <>
                <div className="flex gap-3 items-center my-4">
                  <Button
                    variant="outline"
                    disabled={blocked || !page}
                    onClick={() => update(page - 1)}
                  >
                    Previous
                  </Button>
                  Page {page + 1} of {Math.ceil(data.total / 50)}
                  <Button
                    variant="outline"
                    disabled={blocked || (page + 1) * 50 >= data.total}
                    onClick={() => update(page + 1)}
                  >
                    Next
                  </Button>
                </div>
                <table>
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Problem</th>
                      <th>Rating</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.problems.map((p, i) => (
                      <tr key={i}>
                        <td>{problemId(p)}</td>
                        <td>{p.name}</td>
                        <td>{p.rating ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </>
        )}
        {data &&
          section === "Submissions" &&
          (!profile ? (
            <section>Track a handle in Profile to load public history.</section>
          ) : (
            <>
              <p>
                {profile.handle} · Last checked {date(data.history_at)}
              </p>
              <p className="mb-5">
                Latest 50 observed submissions. Codeforces verdicts can change.
                Older observations may no longer be visible.
              </p>
              {!data.submissions.length ? (
                <section>
                  {data.history_at
                    ? "No visible submissions."
                    : "Refresh the account to load history."}
                </section>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>Submission</th>
                      <th>Problem</th>
                      <th>Verdict / test set</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.submissions.map(({ submission: s, observed }) => (
                      <tr key={s.id}>
                        <td>
                          #{s.id}
                          <p>{date(s.creationTimeSeconds * 1000)}</p>
                        </td>
                        <td>
                          {problemId(s.problem)} · {s.problem.name}
                          <p>{s.programmingLanguage}</p>
                        </td>
                        <td>
                          {s.verdict ?? "Pending or unknown"} · {s.testset}
                          <p>Seen {date(observed)}</p>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          ))}
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
