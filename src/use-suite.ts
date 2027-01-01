import { Channel, invoke } from "@tauri-apps/api/core";
import { useEffect, useRef, useState } from "react";
import type { RuntimeProfile } from "./code-language";
import {
  events,
  helper,
  tools,
  type Preferences,
  type FileInfo,
} from "./integrations";
import {
  checkSuite,
  sameRun,
  type Mode,
  type LocalCase,
  type Progress,
  type Stage,
  type Recorded,
} from "./local-tests";

type Job = { id?: number; stopping: boolean };
type Report = {
  records: Record<string, Recorded>;
  pending: string[];
  current?: string;
  build?: Stage & { source: string; config: string };
  outcome?: string;
};
function cancel(job: Job) {
  job.stopping = true;
  if (job.id !== undefined)
    return helper<boolean>("runner", { action: "cancel", id: job.id });
}

export function useSuite(
  info: FileInfo,
  runtime: RuntimeProfile,
  prefs: Preferences,
  source: string,
  mode: Mode,
  revision: number,
) {
  const active = useRef<Job | null>(null);
  const [report, setReport] = useState<Report>({ records: {}, pending: [] });
  const [busy, setBusy] = useState(false);
  const [stopping, setStopping] = useState(false);
  const options = {
    ...tools(prefs),
    target: runtime.jvmTarget ?? prefs.target,
    runtime: runtime.runtime,
    warnings: prefs.warnings,
    seconds: prefs.seconds,
    language: info.language,
  };
  const now = { source, mode, config: JSON.stringify([runtime.id, options]) };
  useEffect(
    () => () => {
      const job = active.current;
      active.current = null;
      if (job) cancel(job)?.catch(() => {});
    },
    [],
  );
  useEffect(() => {
    setReport((prev) => ({
      ...prev,
      records: Object.fromEntries(
        Object.entries(prev.records).filter(([, r]) => !r.test.sample),
      ),
    }));
  }, [revision]);

  function stop() {
    const job = active.current;
    if (!job) return;
    setStopping(true);
    cancel(job)?.catch(() => {
      if (active.current === job) setStopping(false);
    });
  }

  function forget(id: string) {
    setReport((prev) => {
      const records = { ...prev.records };
      delete records[id];
      return {
        ...prev,
        records,
        pending: prev.pending.filter((value) => value !== id),
      };
    });
  }

  function recheck(test: LocalCase) {
    const r = report.records[test.id];
    if (!r || !sameRun(r, test, now) || r.stage.status !== "exit 0") return;
    setReport({
      ...report,
      records: { ...report.records, [test.id]: { ...r, test, mode } },
    });
  }

  async function run(tests: LocalCase[], name: (c: LocalCase) => string) {
    if (
      active.current ||
      !source ||
      !runtime.localRunnable ||
      runtime.languageId !== info.language.toLowerCase()
    )
      return;
    const request = {
      action: "suite",
      ...options,
      source,
      inputs: tests.map((c) => c.input),
    };
    const warning = checkSuite(request);
    if (warning) {
      setReport((prev) => ({
        ...prev,
        outcome:
          typeof warning === "string"
            ? warning
            : "Source and input exceed 64 KiB.",
        current:
          typeof warning === "string" ? undefined : name(tests[warning.index]),
      }));
      return;
    }
    const job: Job = { stopping: false };
    active.current = job;
    setBusy(true);
    setStopping(false);
    const pending = tests.map((t) => t.id);
    const records = Object.fromEntries(
      Object.entries(report.records).filter(([id]) => !pending.includes(id)),
    );
    const next: Report = { records, pending };
    setReport({ ...next });
    const seen = new Set<number>();
    function receive(event: Progress) {
      if (event.kind === "job") {
        job.id = event.id;
        if (job.stopping || active.current !== job)
          cancel(job)?.catch(() => {
            if (active.current === job) setStopping(false);
          });
        return;
      }
      if (active.current !== job) return;
      if (event.kind === "start") {
        next.current = event.index < 0 ? "compile" : tests[event.index].id;
      } else if (event.kind === "result" && !seen.has(event.index)) {
        seen.add(event.index);
        if (event.index === -1) next.build = { ...event, ...now };
        else {
          const test = tests[event.index];
          next.records = {
            ...next.records,
            [test.id]: { ...now, test, stage: event },
          };
          next.pending = next.pending.filter((id) => id !== test.id);
        }
        events.emit("tested", {
          ...info,
          status: event.index < 0 ? "compile " + event.status : event.status,
        });
        next.current = undefined;
      } else if (event.kind === "done") next.outcome = event.status;
      setReport({ ...next });
    }
    try {
      const progress = new Channel<Progress>(receive);
      const final = await invoke<Progress[]>("run_suite", {
        request,
        progress,
      });
      for (const event of final) if (event.kind !== "start") receive(event);
    } catch (error) {
      next.outcome = error === "Busy" ? "Runner busy" : "Run unavailable";
    } finally {
      if (active.current === job) {
        active.current = null;
        setReport({ ...next, current: undefined });
        setBusy(false);
        setStopping(false);
      }
    }
  }
  return { report, run, now, busy, stopping, stop, recheck, forget };
}
