import { Brand } from "./brand";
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
  UserRound,
  Sparkles,
  PlayCircle,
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
import {
  day,
  keyOf,
  summarize,
  migrateStatements,
  useStored,
  type Journal,
} from "./practice";
import { Activity, Analytics, Bars, History, date } from "./insights";
import { Workspace, type Save } from "./workspace";
import { Catalog } from "./catalog";
import "./style.css";
import { Settings } from "./settings";
import {
  chord,
  defaults,
  events,
  subscribeActivity,
  waka,
  type Preferences,
  type Change,
} from "./integrations";

const nav = {
  Home: House,
  Problemset: ListFilter,
  Workspace: SquareTerminal,
  Submissions: Clock,
  Analytics: ChartNoAxesColumn,
  Notebook: Notebook,
  Settings: Settings2,
};
type Page = keyof typeof nav;
const pages = Object.keys(nav) as Page[];
type Cache = ReturnType<typeof useCache>;
function App() {
  const [stored, persist, prefError] = useStored<Preferences>(
    "editor",
    defaults,
  );
  const prefs = { ...defaults, ...stored };
  const set: Change = (patch) => persist({ ...prefs, ...patch });
  const cache = useCache(prefs.syncOnStart && !prefError);
  return cache.data ? (
    <Desktop
      key={cache.data.profile?.handle.toLowerCase() ?? ""}
      {...cache}
      {...{ prefs, set, prefError }}
      data={cache.data}
    />
  ) : (
    <main>
      <Brand />
      <p role="status">{cache.busy || cache.error}</p>
      {!cache.busy && (
        <button onClick={() => cache.update("Cache")}>Reload cache</button>
      )}
    </main>
  );
}
function Desktop({
  prefs,
  set,
  prefError,
  data,
  busy,
  error,
  update,
  connection,
  diagnostics,
  dismiss,
}: Cache & {
  data: Snapshot;
  prefs: Preferences;
  set: Change;
  prefError: boolean;
}) {
  const user = data.profile,
    scope = user?.handle.toLowerCase() ?? "@guest";
  const [journal, write, failed] = useStored<Journal>(
    "journal." + scope,
    {},
    migrateStatements,
  );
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
  const { tracking, project, vault, keys } = prefs;
  const [initial, category] = useState<"General" | "Integrations">("General");
  const [status, report] = useState("");
  useEffect(() => {
    if (!tracking) return;
    let live = true;
    let latest = 0;
    const off = subscribeActivity(events, (info, write) => {
      const sequence = ++latest;
      report("Sending…");
      waka("beat", { ...info, write, project, vault })
        .then((result) => {
          if (live && latest === sequence) report(result);
        })
        .catch(() => {
          if (live && latest === sequence) report("CLI unavailable");
        });
    });
    return () => {
      live = false;
      off();
    };
  }, [tracking, project, vault]);
  const indicator = tracking ? status || "Ready" : "Off";
  const [page, setPage] = useState<Page>(
      pages.includes(prefs.start as Page) ? (prefs.start as Page) : "Home",
    ),
    [editing, edit] = useState(false),
    [focused, setFocus] = useState(false);
  const [query, search] = useState(""),
    [index, highlight] = useState(0);
  const confirmClear = useRef<HTMLDialogElement>(null);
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
        e.expected ||
        e.actual ||
        e.input,
    )
    .map((e) => catalog.get(keyOf(e.problem)) ?? e.problem);
  const save: Save = (problem, patch) => {
    const k = keyOf(problem);
    return write({ ...journal, [k]: { ...journal[k], problem, ...patch } });
  };
  function go(next: Page) {
    category("General");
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
      if (
        palette.current?.open ||
        confirmClear.current?.open ||
        e.defaultPrevented ||
        (e.target as HTMLElement).closest(".preferences input[readonly]")
      )
        return;
      const key = chord(e);
      const destination = pages.find((p) => keys[p] === key);
      if (
        destination ||
        key === keys.Commands ||
        key === keys.Focus ||
        key === keys.Save
      )
        e.stopPropagation();
      if (key === keys.Commands) {
        e.preventDefault();
        commands();
      } else if (destination) {
        e.preventDefault();
        go(destination);
      } else if (key === keys.Focus && page === "Workspace" && selected) {
        e.preventDefault();
        toggle();
      } else if (key === keys.Save && page === "Workspace" && selected) {
        e.preventDefault();
        if (!e.repeat) document.getElementById("saveDraft")?.click();
      } else if (e.key === "Escape") setFocus(false);
      else if (
        e.key === "/" &&
        !(e.target as HTMLElement).closest(
          "textarea,input,select,[contenteditable]",
        )
      ) {
        e.preventDefault();
        document.getElementById("search")?.focus();
      }
    }
    window.addEventListener("keydown", shortcut, true);
    return () => window.removeEventListener("keydown", shortcut, true);
  }, [page, selected, keys]);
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
          <small className="rating">{p.rating ?? "—"}</small>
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
      Codeforces · {data.submissions.length.toLocaleString()} cached submissions
      · {stats.solved.size.toLocaleString()} distinct solves ·{" "}
      {data.history_complete
        ? "Full public history checked " + date(data.history_at)
        : "Refresh account to load full history."}
    </p>
  );
  return (
    <div
      className="shell"
      data-theme={theme}
      data-accent={prefs.accent}
      data-compact={prefs.compact}
      style={{ fontFamily: prefs.ui }}
    >
      {!focused && (
        <aside>
          <Brand />
          <button className="command" onClick={commands}>
            <Command />
            Commands <kbd>{keys.Commands}</kbd>
          </button>
          <nav>
            {pages.map((p) => {
              const Icon = nav[p];
              return (
                <button
                  key={p}
                  title={keys[p]}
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
              <UserRound />
              Change handle
            </button>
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
                    update(
                      isCatalog ? "Catalog" : { Account: user!.handle },
                      prefs.catalog,
                    )
                  }
                >
                  <RefreshCw />
                  {isCatalog ? "Refresh catalog" : "Refresh account"}
                </button>
              )}
            </div>
          </header>
        )}
        {error && (
          <div className="sync-note" role="status">
            {error}
            <button onClick={dismiss}>Dismiss</button>
          </div>
        )}
        {(prefError || failed || themeError || rangeError || lastError) && (
          <div role="alert">
            Local changes could not be saved. Copy your work before leaving.
          </div>
        )}
        <main key={page} tabIndex={-1}>
          {page === "Settings" && (
            <Settings
              key={initial}
              {...{ prefs, set, theme, switchTheme, initial }}
              status={indicator}
              diagnostics={diagnostics}
              syncAll={
                user && !busy
                  ? () => void update({ Account: user.handle }, "always")
                  : undefined
              }
              account={user?.handle}
              total={data.total}
              changeHandle={() => {
                go("Home");
                edit(true);
              }}
              clear={() => confirmClear.current?.showModal()}
            />
          )}
          {page === "Home" && (
            <>
              {(!user || editing) && (
                <section className={user ? "change" : "welcome"}>
                  {!user && (
                    <>
                      <Brand />
                      <h1>A better space to think.</h1>
                    </>
                  )}
                  <h2>Track a public handle</h2>
                  <p>
                    View your Codeforces profile and public submissions offline.
                    No sign-in required. Each handle has its own local drafts.
                  </p>
                  <form
                    className="row"
                    onSubmit={async (ev) => {
                      ev.preventDefault();
                      const name = String(
                        new FormData(ev.currentTarget).get("handle"),
                      ).trim();
                      if (
                        name &&
                        (await update({ Account: name }, prefs.catalog))
                      )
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
                  {!user && (
                    <div className="guest">
                      <small>
                        Practicing as a guest? Your work stays on this device.
                      </small>
                      <button className="link" onClick={() => go("Notebook")}>
                        Open notebook <ArrowRight />
                      </button>
                    </div>
                  )}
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
                        <h2>
                          Welcome back, <span>{user.handle}</span>
                        </h2>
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
              {user || unfinished.length || data.total ? (
                <div className="columns">
                  {user && (
                    <div className="stack">
                      <section>
                        <Activity stats={stats} />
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
                    </div>
                  )}
                  <div className="stack">
                    <section>
                      <h2>
                        <PlayCircle />
                        Continue working
                      </h2>
                      {links(unfinished, "No unfinished attempts or drafts.")}
                    </section>
                    <section>
                      <h2>
                        <Sparkles />
                        Practice picks
                      </h2>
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
                    {user && (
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
                    )}
                  </div>
                </div>
              ) : null}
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
                    " · Solves reflect cached submissions."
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
                {...{ save, data, toggle, prefs, set, scope }}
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
          <button
            className="tracker"
            title={diagnostics}
            onClick={() => {
              go("Settings");
              category("Integrations");
            }}
          >
            {busy || connection}
          </button>
          <span>
            {user ? user.handle + " · " + date(data.profile_at) : "Guest"}
          </span>
          <button
            className="tracker"
            onClick={() => {
              go("Settings");
              category("Integrations");
            }}
          >
            WakaTime · {indicator}
          </button>
          {keys.Commands} · Commands
        </footer>
      </div>
      <dialog ref={confirmClear} aria-labelledby="clear-title">
        <form method="dialog" className="confirm">
          <h2 id="clear-title">Clear cached problems?</h2>
          <p>Your drafts and submission history will stay on this device.</p>
          <div className="row">
            <button autoFocus>Cancel</button>
            <button
              className="primary"
              disabled={!!busy}
              onClick={() => void update("Clear")}
            >
              Clear catalog
            </button>
          </div>
        </form>
      </dialog>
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
                {pages.includes(label as Page) ? keys[label as Page] : ""}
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
