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

export function failure(error: unknown, data?: Partial<Snapshot>) {
  const sync = (error as { Sync?: Record<string, unknown> } | null)?.Sync;
  const method = typeof sync?.method === "string" ? sync.method : "";
  const resource = resources.get(method);
  if (!sync || !resource) return { text: message(error), detail: "" };
  const cached =
    method === "user.info"
      ? data?.profile_at
      : method === "user.status"
        ? data?.history_at
        : data?.catalog_at;
  const text =
    resource +
    " · " +
    message(sync.cause) +
    (cached
      ? " Existing cache kept."
      : " No cached " + resource.toLowerCase() + " available.");
  const number = (v: unknown) =>
    typeof v === "number" && Number.isSafeInteger(v) ? v : "—";
  const detail = [
    method,
    "HTTP " + number(sync.status),
    number(sync.attempts) + " attempt(s)",
    number(sync.elapsed_ms) + " ms",
    "Proxy environment " + (sync.proxy_env === true ? "set" : "unset"),
  ].join(" · ");
  return { text, detail };
}

export function problemId(p: Problem) {
  return String(p.contestId ?? "") + p.index;
}
export function useCache() {
  const [data, setData] = useState<Snapshot>();
  const [busy, setBusy] = useState("Loading cache…");
  const [error, setError] = useState("");

  const [connection, setConnection] = useState("Not checked");
  const [diagnostics, setDiagnostics] = useState("No sync this session.");

  async function load() {
    const result = await invoke<Snapshot>("snapshot");
    setData(result);
    return result;
  }
  useEffect(() => {
    void load()
      .catch((e) => setError(message(e)))
      .finally(() => setBusy(""));
  }, []);
  async function update(
    action: "Cache" | { Account: string } | "Catalog" | "Clear",
    download: boolean | "always" = true,
  ) {
    if (busy) return;
    setError("");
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
        const old = new Map(
          data?.submissions.map((r) => [r.submission.id, r.submission]),
        );
        for (const {
          submission: { id, verdict, testset, programmingLanguage },
        } of next.submissions) {
          const prev = old.get(id);
          if (
            verdict &&
            (prev?.verdict !== verdict || prev?.testset !== testset)
          )
            events.emit("verdict", {
              id,
              verdict,
              testset,
              programmingLanguage,
            });
        }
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
      setDiagnostics(
        (action === "Catalog"
          ? "Problemset"
          : includeCatalog
            ? "Profile, history and problemset"
            : "Profile and history") +
          " updated · " +
          new Date().toLocaleString(),
      );
      return true;
    } catch (e) {
      let latest;
      try {
        latest = await load();
      } catch {
        setError(message("Storage"));
        if (remote) {
          setConnection("Sync failed");
          setDiagnostics(message("Storage"));
        }
        return;
      }
      const { text, detail } = failure(e, latest);
      setError(text);
      if (remote) {
        setConnection("Sync failed");
        setDiagnostics(
          [new Date().toLocaleString(), text, detail]
            .filter(Boolean)
            .join(" · "),
        );
      }
    } finally {
      setBusy("");
    }
  }
  return {
    data,
    busy,
    error,
    update,
    connection,
    diagnostics,
    dismiss: () => setError(""),
  };
}
