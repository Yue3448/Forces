import { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  House,
  ListFilter,
  SquareTerminal,
  ChartNoAxesColumn,
  History as Clock,
  Notebook,
  Command,
  Sun,
  Moon,
  RefreshCw,
  ArrowRight,
  Database,
  Settings2,
  Flame,
  CheckCheck,
} from "lucide-react";
import { problemId, useCache, type Problem, type Snapshot } from "./state";
import { day, keyOf, summarize, useStored, type Journal } from "./practice";
import { Activity, Analytics, Bars, History, date } from "./insights";
import { Workspace, type Save } from "./workspace";
import { Catalog } from "./catalog";
import "./style.css";

const nav = {
  Home: House,
  Problemset: ListFilter,
  Workspace: SquareTerminal,
  Submissions: Clock,
  Analytics: ChartNoAxesColumn,
  Notebook: Notebook,
};
type Page = keyof typeof nav;
const pages = Object.keys(nav) as Page[];
type Cache = ReturnType<typeof useCache>;
function App() {
  const cache = useCache();
  return cache.data ? (
    <Desktop
      key={cache.data.profile?.handle.toLowerCase() ?? ""}
      {...cache}
      data={cache.data}
    />
  ) : (
    <main>
      <h1>Forces</h1>
      <p role="status">{cache.busy || cache.error}</p>
      {!cache.busy && (
        <button onClick={() => cache.update("Cache")}>Reload cache</button>
      )}
    </main>
  );
}
function Desktop({ data, busy, error, update }: Cache & { data: Snapshot }) {
  const user = data.profile,
    scope = user?.handle.toLowerCase() ?? "@guest";
  const [journal, write, failed] = useStored<Journal>("journal." + scope, {});
  const [theme, setTheme, themeError] = useStored("theme", "dark");
  const [range, setRange, rangeError] = useStored("range." + scope, {
    min: 800,
    max: 1400,
    topic: "",
  });
  const [selected, choose, lastError] = useStored<Problem | null>(
    "last." + scope,
    null,
  );
  const [page, setPage] = useState<Page>("Home"),
    [editing, edit] = useState(false),
    [focused, setFocus] = useState(false);
  const [query, search] = useState(""),
    [index, highlight] = useState(0);
  const palette = useRef<HTMLDialogElement>(null);
  const [today, tick] = useState(() => day(new Date()));
  useEffect(() => {
    const timer = setInterval(() => tick(day(new Date())), 60000);
    return () => clearInterval(timer);
  }, []);
  const stats = useMemo(() => summarize(data, today), [data, today]);
  const catalog = useMemo(
    () => new Map(data.problems.map((p) => [keyOf(p), p])),
    [data],
  );
  const topics = useMemo(
    () => [...new Set(data.problems.flatMap((p) => p.tags ?? []))].sort(),
    [data],
  );
  const saved = Object.values(journal)
    .reverse()
    .filter(
      (e) =>
        e.bookmark ||
        e.revision ||
        e.mark ||
        e.draft ||
        e.notes ||
        e.statement ||
        e.expected ||
        e.actual,
    )
    .map((e) => catalog.get(keyOf(e.problem)) ?? e.problem);
  const save: Save = (problem, patch) => {
    const k = keyOf(problem);
    write({ ...journal, [k]: { ...journal[k], problem, ...patch } });
  };
  function go(next: Page) {
    setPage(next);
    setFocus(false);
    edit(false);
    palette.current?.close();
    requestAnimationFrame(() => document.querySelector("main")?.focus());
  }
  function open(p: Problem) {
    choose(catalog.get(keyOf(p)) ?? p);
    go("Workspace");
  }
  function toggle() {
    setFocus((v) => !v);
  }
  function commands() {
    search("");
    highlight(0);
    palette.current?.showModal();
  }
  function switchTheme() {
    setTheme(theme === "dark" ? "light" : "dark");
  }
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (e.ctrlKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        commands();
        return;
      }
      if (palette.current?.open) return;
      if (e.altKey && pages[+e.key - 1]) {
        e.preventDefault();
        go(pages[+e.key - 1]);
      }
      if (e.key === "Escape") setFocus(false);
      if (
        e.ctrlKey &&
        e.shiftKey &&
        e.key.toLowerCase() === "f" &&
        selected &&
        page === "Workspace"
      ) {
        e.preventDefault();
        toggle();
      }
      if (
        e.key === "/" &&
        !(e.target as HTMLElement).closest("textarea,input,select")
      ) {
        e.preventDefault();
        document.getElementById("search")?.focus();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [page, selected]);
  const actions: [string, () => void][] = [
    ...pages.map((p): [string, () => void] => [p, () => go(p)]),
    ["Toggle theme", switchTheme],
    [
      "Change handle",
      () => {
        go("Home");
        edit(true);
      },
    ],
  ];
  if (page === "Workspace" && selected) actions.push(["Toggle focus", toggle]);
  const matches = actions.filter(([label]) =>
    label.toLowerCase().includes(query.toLowerCase()),
  );
  const isCatalog = page === "Problemset";
  const unfinished = [
    ...new Map([
      ...stats.attempts,
      ...saved
        .filter((p) => journal[keyOf(p)].draft)
        .map((p) => [keyOf(p), p] as const),
    ]).values(),
  ]
    .reverse()
    .filter((p) => !stats.solved.has(keyOf(p)) && !journal[keyOf(p)]?.mark);
  const recommended =
    page !== "Home"
      ? []
      : data.problems.filter(
          (p) =>
            p.rating != null &&
            p.rating >= range.min &&
            p.rating <= range.max &&
            (!range.topic || p.tags?.includes(range.topic)) &&
            !stats.attempts.has(keyOf(p)) &&
            !journal[keyOf(p)]?.mark &&
            !journal[keyOf(p)]?.draft,
        );
  function links(rows: Problem[], empty: string) {
    return rows.length ? (
      rows.slice(0, 4).map((p) => (
        <button className="item" key={keyOf(p)} onClick={() => open(p)}>
          <code>{problemId(p)}</code>
          <span>{p.name}</span>
          <small>{p.rating ?? "—"}</small>
        </button>
      ))
    ) : (
      <p>{empty}</p>
    );
  }
  const browse = (
    <button className="primary" onClick={() => go("Problemset")}>
      Browse problemset
      <ArrowRight />
    </button>
  );
  const coverage = (
    <p>
      Codeforces · {data.submissions.length} recent observations (50 max) ·
      History checked {date(data.history_at)}. Gaps and rejudges are possible.
    </p>
  );
  return (
    <div className="shell" data-theme={theme}>
      {!focused && (
        <aside>
          <div className="brand">
            <svg viewBox="0 0 32 32" width="28" height="28" fill="currentColor">
              <path d="M1 27 12 5h19l-3 6H16L8 27zm12 0 6-12h8l-3 6h-2l-3 6z" />
            </svg>
            Forces
          </div>
          <button className="command" onClick={commands}>
            <Command />
            Commands <kbd>Ctrl K</kbd>
          </button>
          <nav>
            {pages.map((p, i) => {
              const Icon = nav[p];
              return (
                <button
                  key={p}
                  title={"Alt+" + (i + 1)}
                  aria-current={page === p ? "page" : undefined}
                  onClick={() => go(p)}
                >
                  <Icon />
                  {p}
                </button>
              );
            })}
          </nav>
          <div className="bottom">
            <button onClick={switchTheme}>
              {theme === "dark" ? <Sun /> : <Moon />}
              {theme === "dark" ? "Light" : "Dark"} theme
            </button>
            <button
              onClick={() => {
                go("Home");
                edit(true);
              }}
            >
              <Settings2 />
              Change handle
            </button>
            <small>
              Unofficial Codeforces client
              <br />
              Developed with OpenAI Codex under human direction
            </small>
          </div>
        </aside>
      )}
      <div className="body">
        {!focused && (
          <header>
            <h1>{page}</h1>
            <div className="row">
              {page === "Home" && browse}
              {(isCatalog || user) && (
                <button
                  disabled={!!busy}
                  onClick={() =>
                    update(isCatalog ? "Catalog" : { Account: user!.handle })
                  }
                >
                  <RefreshCw />
                  {isCatalog ? "Refresh catalog" : "Refresh account"}
                </button>
              )}
            </div>
          </header>
        )}
        {error && <div role="alert">{error} Showing cached data.</div>}
        {(failed || themeError || rangeError || lastError) && (
          <div role="alert">
            Local changes could not be saved. Copy your work before leaving.
          </div>
        )}
        <main key={page} tabIndex={-1}>
          {page === "Home" && (
            <>
              {(!user || editing) && (
                <section className="welcome">
                  <h2>Track a public handle</h2>
                  <p>
                    Load your Codeforces profile and recent submissions for
                    offline browsing. No sign-in required. Local work is
                    separate for each handle and guest.
                  </p>
                  <form
                    className="row"
                    onSubmit={async (ev) => {
                      ev.preventDefault();
                      const name = String(
                        new FormData(ev.currentTarget).get("handle"),
                      ).trim();
                      if (name && (await update({ Account: name })))
                        edit(false);
                    }}
                  >
                    <input
                      name="handle"
                      aria-label="Codeforces handle"
                      placeholder="Codeforces handle"
                      autoComplete="off"
                      spellCheck={false}
                      required
                      maxLength={64}
                      disabled={!!busy}
                    />
                    <button className="primary" disabled={!!busy}>
                      Track handle
                    </button>
                    {user && (
                      <button type="button" onClick={() => edit(false)}>
                        Cancel
                      </button>
                    )}
                  </form>
                </section>
              )}
              {user && (
                <>
                  <section className="profile">
                    <div className="row">
                      <div className="avatar">
                        {user.handle[0].toUpperCase()}
                      </div>
                      <div>
                        <h2>{user.handle}</h2>
                        <small>
                          {user.rank ?? "Unrated"} · Peak{" "}
                          {user.maxRating ?? "—"}
                        </small>
                      </div>
                    </div>
                    <div className="metrics">
                      <div>
                        <strong>{user.rating ?? "—"}</strong>Rating
                      </div>
                      <div>
                        <strong>
                          <CheckCheck />
                          {stats.solved.size}
                        </strong>
                        Observed solves
                      </div>
                      <div title="Consecutive local days with submissions through today">
                        <strong>
                          <Flame />
                          {stats.streak}
                        </strong>
                        Day streak
                      </div>
                    </div>
                  </section>
                  {coverage}
                </>
              )}
              <div className="columns">
                {!user && (
                  <section>
                    <h2>Practice without a handle</h2>
                    <p>
                      Browse cached problems, keep a draft and collect problems
                      for revision in Notebook. Guest work stays on this device.
                    </p>
                    <button onClick={() => go("Notebook")}>
                      Open notebook <ArrowRight />
                    </button>
                  </section>
                )}
                {user && (
                  <>
                    <section>
                      <Activity stats={stats} />
                    </section>
                    <section>
                      <div className="line">
                        <h2>Solved by difficulty</h2>
                        <button
                          className="link"
                          onClick={() => go("Analytics")}
                        >
                          View all <ArrowRight />
                        </button>
                      </div>
                      <div className="limited" tabIndex={0}>
                        <Bars rows={stats.difficulties} />
                      </div>
                    </section>
                    <section>
                      <div className="line">
                        <h2>Recent submissions</h2>
                        <button
                          className="link"
                          onClick={() => go("Submissions")}
                        >
                          View all <ArrowRight />
                        </button>
                      </div>
                      <History data={data} open={open} short />
                    </section>
                  </>
                )}
                <div className="stack">
                  <section>
                    <h2>Continue working</h2>
                    {links(unfinished, "No unfinished attempts or drafts.")}
                  </section>
                  <section>
                    <h2>Practice picks</h2>
                    <div className="row">
                      <input
                        aria-label="Minimum practice rating"
                        type="number"
                        step="100"
                        value={range.min}
                        onChange={(e) =>
                          setRange({ ...range, min: +e.target.value })
                        }
                      />
                      –
                      <input
                        aria-label="Maximum practice rating"
                        type="number"
                        step="100"
                        value={range.max}
                        onChange={(e) =>
                          setRange({ ...range, max: +e.target.value })
                        }
                      />
                      <select
                        aria-label="Practice topic"
                        value={range.topic}
                        onChange={(e) =>
                          setRange({ ...range, topic: e.target.value })
                        }
                      >
                        <option value="">All topics</option>
                        {topics.map((t) => (
                          <option key={t}>{t}</option>
                        ))}
                      </select>
                    </div>
                    {links(
                      recommended,
                      data.total
                        ? "No matches. Adjust the rating range or topic."
                        : "Refresh the problemset to get suggestions.",
                    )}
                  </section>
                </div>
              </div>
            </>
          )}
          {page === "Analytics" && (
            <>
              {coverage}
              <Analytics stats={stats} />
            </>
          )}
          {page === "Submissions" && (
            <>
              {coverage}
              <History data={data} open={open} />
            </>
          )}
          {(isCatalog || page === "Notebook") && (
            <>
              <p>
                {isCatalog
                  ? data.total.toLocaleString() +
                    " problems · Updated " +
                    date(data.catalog_at) +
                    " · Solves reflect up to 50 observations."
                  : "Local drafts, notes and learning marks · Filter by Revision to review your queue."}
              </p>
              {isCatalog && !data.total ? (
                <section>
                  Refresh the catalog to download problem metadata.
                </section>
              ) : (
                <Catalog
                  list={isCatalog ? data.problems : saved}
                  {...{ stats, journal, save, open, topics }}
                />
              )}
            </>
          )}
          {page === "Workspace" &&
            (selected ? (
              <Workspace
                key={keyOf(selected)}
                entry={journal[keyOf(selected)] ?? { problem: selected }}
                {...{ save, data, toggle }}
                focus={focused}
              />
            ) : (
              <section>
                <h2>Choose a problem to start a draft</h2>
                {browse}
              </section>
            ))}
        </main>
        <footer role="status">
          <Database />
          {busy || "Local cache"} · {user?.handle ?? "Guest"}
          <span>{user && "Profile updated " + date(data.profile_at)}</span>Ctrl
          K · Commands
        </footer>
      </div>
      <dialog
        aria-label="Commands"
        ref={palette}
        onClick={(ev) => {
          if (ev.target === palette.current) palette.current.close();
        }}
      >
        <div className="stack">
          <input
            autoFocus
            aria-label="Find command"
            placeholder="Find a command…"
            value={query}
            onChange={(e) => {
              search(e.target.value);
              highlight(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                matches[index]?.[1]();
                palette.current?.close();
              }
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                highlight(
                  (index + (e.key === "ArrowDown" ? 1 : -1) + matches.length) %
                    (matches.length || 1),
                );
              }
            }}
          />
          {matches.map(([label, action], i) => (
            <button
              key={label}
              aria-pressed={i === index}
              onClick={() => {
                action();
                palette.current?.close();
              }}
            >
              {label}
              <kbd>
                {pages.includes(label as Page)
                  ? "Alt " + (pages.indexOf(label as Page) + 1)
                  : ""}
              </kbd>
            </button>
          ))}
          {!matches.length && <p>No commands found.</p>}
        </div>
      </dialog>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
