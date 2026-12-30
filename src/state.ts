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
    download = true,
  ) {
    if (busy) return;
    setError("");
    setBusy(
      action === "Cache"
        ? "Loading cache…"
        : action === "Catalog"
          ? "Updating problemset…"
          : "Updating profile and history…",
    );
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
      if (download && action !== "Catalog" && !next.catalog_at) {
        setBusy("Downloading problemset…");
        await invoke("synchronize", { request: "Catalog" });
        await load();
      }
      return true;
    } catch (e) {
      setError(message(e));
      await load().catch(() => setError(message("Storage")));
    } finally {
      setBusy("");
    }
  }
  return { data, busy, error, update };
}
