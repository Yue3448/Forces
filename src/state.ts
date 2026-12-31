import { translator } from "./i18n";
import { defaultLocale, type InterfaceLocale } from "./languages";
import { events } from "./integrations";
import { invoke } from "@tauri-apps/api/core";
import { useEffect, useState } from "react";

export type Problem = {
  contestId: number | null;
  index: string;
  tags?: string[];
  name: string;
  rating: number | null;
};
export type Submission = {
  id: number;
  problem: Problem;
  creationTimeSeconds: number;
  programmingLanguage: string;
  verdict: string | null;
  testset: string;
};
export type Snapshot = {
  profile: {
    handle: string;
    rank: string | null;
    rating: number | null;
    maxRating: number | null;
  } | null;
  profile_at: number | null;
  catalog_at: number | null;
  history_at: number | null;
  history_complete: boolean;
  problems: Problem[];
  total: number;
  submissions: { submission: Submission; observed: number }[];
};
const errors = new Map([
  ["Offline", "Could not contact Codeforces. Check your connection."],
  [
    "ClientSetup",
    "Could not initialize the HTTPS client. Check the system certificate store.",
  ],
  ["Timeout", "Codeforces timed out. Check your connection or VPN."],
  ["Dns", "DNS lookup failed. Check your resolver or VPN."],
  [
    "Tls",
    "Secure connection failed. Check the system clock and trusted certificates.",
  ],
  ["Proxy", "The proxy refused the connection. Check your proxy settings."],
  ["Interrupted", "The connection closed before the download finished."],
  [
    "UnknownHandle",
    "Codeforces could not find this current handle. Check the spelling.",
  ],
  ["ApiFailure", "The Codeforces API rejected the request."],
  ["Restricted", "Access restricted. Synchronization stopped."],
  ["Throttled", "Codeforces is limiting requests. Please try again later."],
  [
    "InvalidHandle",
    "Enter one Codeforces handle using letters, numbers, dots, underscores or hyphens.",
  ],
  ["Unavailable", "Codeforces is unavailable. Try again later."],
  ["Busy", "A refresh is already running."],
  ["InvalidResponse", "Unexpected response from Codeforces."],
  [
    "HistoryChanged",
    "Submission history changed during sync. Refresh again to finish loading all pages.",
  ],
  ["Storage", "Could not access local storage."],
]);
export function message(error: unknown) {
  return (
    (typeof error === "string" && errors.get(error)) ||
    "Unable to load Forces data."
  );
}
const resources = new Map([
  ["user.info", "Profile"],
  ["user.status", "History"],
  ["problemset.problems", "Problemset"],
]);

type Translate = ReturnType<typeof translator>;

function syncIssue(error: unknown, data?: Partial<Snapshot>) {
  const sync = (error as { Sync?: Record<string, unknown> } | null)?.Sync;
  const method = typeof sync?.method === "string" ? sync.method : "";
  const resource = resources.get(method);
  if (!sync || !resource) return { description: message(error) };
  const cached =
    method === "user.info"
      ? data?.profile_at
      : method === "user.status"
        ? data?.history_at
        : data?.catalog_at;
  const missing =
    method === "user.info"
      ? "No cached profile available."
      : method === "user.status"
        ? "No cached history available."
        : "No cached problemset available.";
  const number = (v: unknown) =>
    typeof v === "number" && Number.isSafeInteger(v) ? v : "—";
  return {
    description: message(sync.cause),
    resource,
    method,
    cache: cached ? "Existing cache kept." : missing,
    status: number(sync.status),
    attempts: number(sync.attempts),
    duration: number(sync.elapsed_ms),
    proxy:
      sync.proxy_env === true
        ? "Proxy environment set"
        : "Proxy environment unset",
  };
}

type SyncIssue = ReturnType<typeof syncIssue>;
function describeIssue(issue: SyncIssue, tr: Translate) {
  const description = tr(issue.description);
  if (!issue.resource) return { text: description, detail: "" };
  return {
    text: tr(issue.resource) + " · " + description + " " + tr(issue.cache),
    detail: [
      issue.method,
      "HTTP " + issue.status,
      tr("{count} attempt(s)", { count: issue.attempts }),
      tr("{duration} ms", { duration: issue.duration }),
      tr(issue.proxy),
    ].join(" · "),
  };
}

export function failure(
  error: unknown,
  data?: Partial<Snapshot>,
  tr = translator(defaultLocale),
) {
  return describeIssue(syncIssue(error, data), tr);
}

export function problemId(p: Problem) {
  return String(p.contestId ?? "") + p.index;
}
function emitVerdicts(previous: Snapshot | undefined, next: Snapshot) {
  const old = new Map(
    previous?.submissions.map((r) => [r.submission.id, r.submission]),
  );
  for (const {
    submission: { id, verdict, testset, programmingLanguage },
  } of next.submissions) {
    const prev = old.get(id);
    if (verdict && (prev?.verdict !== verdict || prev?.testset !== testset))
      events.emit("verdict", {
        id,
        verdict,
        testset,
        programmingLanguage,
      });
  }
}

type HistoryUpdate = { rows: Submission[]; observed: number; full: boolean };

export function mergeStartup(cache: Snapshot, update: HistoryUpdate): Snapshot {
  const byId = new Map(
    cache.submissions.map((row) => [row.submission.id, row]),
  );
  for (const submission of update.rows) {
    byId.set(submission.id, { submission, observed: update.observed });
  }
  return {
    ...cache,
    submissions: [...byId.values()].sort(
      (a, b) => b.submission.id - a.submission.id,
    ),
    history_at: update.full ? update.observed : cache.history_at,
    history_complete: cache.history_complete || update.full,
  };
}

type SyncReport =
  | { kind: "startup"; at: number; checked: number; added: number }
  | { kind: "updated"; at: number; resource: string }
  | { kind: "failure"; at: number; startup?: boolean; issue: SyncIssue };

function describeReport(
  report: SyncReport | undefined,
  tr: Translate,
  locale: InterfaceLocale,
) {
  if (!report) return tr("No sync this session.");
  const date = new Date(report.at).toLocaleString(locale);
  if (report.kind === "startup")
    return tr(
      "Startup · user.status · {checked} checked · {added} new · {date}",
      { ...report, date },
    );
  if (report.kind === "updated")
    return tr("{resource} updated · {date}", {
      resource: tr(report.resource),
      date,
    });
  const { text, detail } = describeIssue(report.issue, tr);
  return [report.startup && tr("Startup"), date, text, detail]
    .filter(Boolean)
    .join(" · ");
}

export function useCache(syncOnStart: boolean, locale: InterfaceLocale) {
  // A preference change applies to the next launch, never to the current session.
  const [startup] = useState(syncOnStart);
  const [data, setData] = useState<Snapshot>();
  const [busy, setBusy] = useState("Loading cache…");
  const [error, setError] = useState<SyncIssue>();

  const [connection, setConnection] = useState<string | number>("Not checked");
  const [report, setReport] = useState<SyncReport>();
  const tr = translator(locale);

  async function load() {
    const result = await invoke<Snapshot>("snapshot");
    setData(result);
    return result;
  }
  useEffect(() => {
    let active = true;
    async function initialize() {
      const cache = await invoke<Snapshot>("snapshot");
      if (!active) return;
      setData(cache);
      if (!startup || !cache.profile) return;
      setBusy("Checking submissions…");
      try {
        const update = await invoke<HistoryUpdate | null>("synchronize", {
          request: "Startup",
        });
        if (!active || !update) return;
        const next = mergeStartup(cache, update);
        setData(next);
        emitVerdicts(cache, next);
        const added = next.submissions.length - cache.submissions.length;
        setConnection(added || "Sync OK");
        setReport({
          kind: "startup",
          at: update.observed,
          checked: update.rows.length,
          added,
        });
      } catch (e) {
        if (!active) return;
        setConnection("Sync failed");
        setReport({
          kind: "failure",
          startup: true,
          at: Date.now(),
          issue: syncIssue(e, cache),
        });
      }
    }
    void initialize()
      .catch((e) => {
        if (active) setError(syncIssue(e));
      })
      .finally(() => {
        if (active) setBusy("");
      });
    return () => {
      active = false;
    };
  }, [startup]);
  async function update(
    action: "Cache" | { Account: string } | "Catalog" | "Clear",
    download: boolean | "always" = true,
  ) {
    if (busy) return;
    setError(undefined);
    setBusy(
      action === "Cache"
        ? "Loading cache…"
        : action === "Clear"
          ? "Clearing catalog…"
          : action === "Catalog"
            ? "Updating problemset…"
            : "Syncing public history…",
    );
    const remote = action !== "Cache" && action !== "Clear";

    try {
      if (action === "Clear") {
        await invoke("clear_catalog");
        await load();
        return true;
      }
      if (action === "Cache") {
        await load();
        return;
      }
      await invoke("synchronize", { request: action });
      const next = await load();

      if (action !== "Catalog") {
        emitVerdicts(data, next);
      }
      const includeCatalog =
        action !== "Catalog" &&
        download &&
        (download === "always" || !next.catalog_at);
      if (includeCatalog) {
        setBusy("Downloading problemset…");
        await invoke("synchronize", { request: "Catalog" });
        await load();
      }
      setConnection("Sync OK");
      setReport({
        kind: "updated",
        at: Date.now(),
        resource:
          action === "Catalog"
            ? "Problemset"
            : includeCatalog
              ? "Profile, history and problemset"
              : "Profile and history",
      });
      return true;
    } catch (e) {
      let latest;
      try {
        latest = await load();
      } catch {
        setError(syncIssue("Storage"));
        if (remote) {
          setConnection("Sync failed");
          setReport({
            kind: "failure",
            at: Date.now(),
            issue: syncIssue("Storage"),
          });
        }
        return;
      }
      const issue = syncIssue(e, latest);
      setError(issue);
      if (remote) {
        setConnection("Sync failed");
        setReport({ kind: "failure", at: Date.now(), issue });
      }
    } finally {
      setBusy("");
    }
  }
  return {
    data,
    busy: tr(busy),
    error: error ? describeIssue(error, tr).text : "",
    update,
    connection:
      typeof connection === "number"
        ? tr("+{count} submissions", { count: connection })
        : tr(connection),
    diagnostics: describeReport(report, tr, locale),
    dismiss: () => setError(undefined),
  };
}
