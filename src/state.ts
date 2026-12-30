import { invoke } from "@tauri-apps/api/core";
import { useEffect, useState } from "react";

type Problem = {
  contestId: number | null;
  index: string;
  name: string;
  rating: number | null;
};
type Submission = {
  id: number;
  problem: Problem;
  creationTimeSeconds: number;
  programmingLanguage: string;
  verdict: string | null;
  testset: string;
};
type Snapshot = {
  profile: {
    handle: string;
    rank: string | null;
    rating: number | null;
    maxRating: number | null;
  } | null;
  profile_at: number | null;
  catalog_at: number | null;
  history_at: number | null;
  problems: Problem[];
  total: number;
  submissions: { submission: Submission; observed: number }[];
};
const errors = new Map([
  ["Offline", "Could not contact Codeforces. Check your connection."],
  ["Restricted", "Access restricted. Synchronization stopped."],
  ["Throttled", "Codeforces is limiting requests. Please try again later."],
  [
    "InvalidHandle",
    "Enter one Codeforces handle using letters, numbers, dots, underscores or hyphens.",
  ],
  [
    "Unavailable",
    "Codeforces could not return this data. Check the handle or try again later.",
  ],
  ["Busy", "A refresh is already running."],
  [
    "InvalidResponse",
    "Unexpected Codeforces data. The previous cache was kept.",
  ],
  ["Storage", "Could not access local storage."],
]);
export function message(error: unknown) {
  return (
    (typeof error === "string" && errors.get(error)) ||
    "Unable to load Forces data."
  );
}
export function problemId(p: Problem) {
  return String(p.contestId ?? "") + p.index;
}
export function useCache() {
  const [data, setData] = useState<Snapshot>();
  const [busy, setBusy] = useState("Loading cache…");
  const [error, setError] = useState("");
  const [page, setPage] = useState(0);

  async function load(target: number) {
    const result = await invoke<Snapshot>("snapshot", { page: target });
    setData(result);
    setPage(target);
    return result;
  }
  useEffect(() => {
    void load(0)
      .catch((e) => setError(message(e)))
      .finally(() => setBusy(""));
  }, []);
  async function update(action: number | { Account: string } | "Catalog") {
    if (busy) return;
    setError("");
    setBusy(
      typeof action === "number"
        ? "Loading cache…"
        : action === "Catalog"
          ? "Updating problemset…"
          : "Updating profile and history…",
    );
    try {
      if (typeof action === "number") {
        await load(action);
        return;
      }
      await invoke("synchronize", { request: action });
      const next = await load(0);
      if (action !== "Catalog" && !next.catalog_at) {
        setBusy("Downloading problemset…");
        await invoke("synchronize", { request: "Catalog" });
        await load(0);
      }
      return true;
    } catch (e) {
      setError(message(e));
      await load(page).catch(() => setError(message("Storage")));
    } finally {
      setBusy("");
    }
  }
  return { data, busy, error, page, update };
}
