import { useInterfaceText } from "./i18n";
import { invoke } from "@tauri-apps/api/core";
import { Copy, RefreshCw } from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { Problem } from "./state";

import type { Sample } from "./statement-conversion";
const ClipboardStatement = lazy(() =>
  import("./clipboard-statement").then((m) => ({
    default: m.ClipboardStatement,
  })),
);

import type { Imported, Library } from "./reader";
const Reader = lazy(() =>
  import("./reader").then((m) => ({ default: m.Reader })),
);

type Availability =
  | { status: "unsupported"; url: string }
  | { status: "missingIdentity" }
  | { status: "failed" };

function OfficialLink({ url }: { url: string }) {
  const tr = useInterfaceText();
  const [message, report] = useState("");
  return (
    <div className="official-link">
      <input
        aria-label={tr("Official problem URL")}
        readOnly
        value={url}
        onFocus={(event) => event.target.select()}
      />
      <button
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            report("Link copied");
          } catch {
            report("Select the link and press Ctrl+C.");
          }
        }}
      >
        <Copy />
        {tr("Copy Codeforces link")}
      </button>
      <small role="status">{tr(message)}</small>
    </div>
  );
}

function ImportControls({
  problem,
  library,
  update,
}: {
  problem: Problem;
  library: Library;
  update: (lib: Library) => boolean;
}) {
  const { contestId, index } = problem;
  const tr = useInterfaceText();
  const [pending, preview] = useState<Imported>();
  const [error, report] = useState("");
  const [busy, setBusy] = useState("");
  const [locale, choose] = useState("unknown");
  const file = useRef<HTMLInputElement>(null);
  const current = useRef(0);
  function cancel() {
    const token = current.current;
    current.current = 0;
    if (token) void invoke("stop_receiver", { token }).catch(() => {});
  }
  useEffect(() => cancel, []);
  async function load(source?: File) {
    const token = crypto.getRandomValues(new Uint32Array(1))[0] || 1;
    current.current = token;
    report("");
    preview(undefined);
    setBusy(
      source
        ? "Reading file…"
        : "Listening for 60 seconds · send this problem from Competitive Companion on port 27127.",
    );
    try {
      if (source && source.size > 1048576) throw "File exceeds 1 MiB.";
      const item = source
        ? await invoke<Imported>("import_statement", {
            contestId,
            index,
            data: new TextDecoder("utf-8", { fatal: true }).decode(
              await source.arrayBuffer(),
            ),
          })
        : await invoke<Imported>("receive_samples", {
            contestId,
            index,
            token,
          });
      if (current.current === token) {
        preview(item);
        choose(item.locale ?? "unknown");
      }
    } catch (err) {
      if (current.current === token)
        report(
          typeof err === "string"
            ? err
            : "Cannot read this import. Use UTF-8 HTML or Companion JSON.",
        );
    } finally {
      if (current.current === token) {
        current.current = 0;
        setBusy("");
      }
    }
  }
  const versions = library.versions;
  const version = pending?.companion ? "samples · " + locale : locale;
  return (
    <>
      <div className="row">
        <input
          hidden
          ref={file}
          type="file"
          accept=".htm,.html,.json"
          onChange={(ev) => {
            const source = ev.target.files?.[0];
            ev.target.value = "";
            if (source) void load(source);
          }}
        />
        <button disabled={!!busy} onClick={() => file.current?.click()}>
          {tr(library.selected ? "Refresh from file" : "Import HTML or JSON")}
        </button>
        <button disabled={!!busy} onClick={() => void load()}>
          {tr("Receive samples")}
        </button>
      </div>
      {busy && (
        <div role="status" className="statement-loading">
          {tr(busy)}
          <button
            onClick={() => {
              cancel();
              setBusy("");
            }}
          >
            {tr("Cancel")}
          </button>
        </div>
      )}
      {error && <p role="alert">{tr(error)}</p>}
      {pending && (
        <div className="import-preview">
          <b>{pending.title}</b>
          <p>
            {tr("{count} examples", { count: pending.tests.length })} ·{" "}
            {tr(
              pending.identified
                ? "Matching URL"
                : "No canonical URL · check the problem before saving",
            )}
          </p>
          <small>
            {tr(
              "Only save material you have permission to keep. Local senders are unverified.",
            )}
          </small>
          <div className="row">
            <select
              aria-label={tr("Import language")}
              value={locale}
              onChange={(ev) => choose(ev.target.value)}
            >
              <option value="unknown">{tr("Language unknown")}</option>
              <option value="en">English</option>
              <option value="ru">Русский</option>
            </select>
            <button
              onClick={() => {
                update({
                  selected: version,
                  versions: { ...versions, [version]: { ...pending, locale } },
                });
                preview(undefined);
              }}
            >
              {tr(versions[version] ? "Replace local copy" : "Save locally")}
            </button>
            <button onClick={() => preview(undefined)}>{tr("Cancel")}</button>
          </div>
        </div>
      )}
      {library.selected && (
        <div className="row">
          <select
            aria-label={tr("Local version")}
            value={library.selected}
            onChange={(event) =>
              update({ ...library, selected: event.target.value })
            }
          >
            {Object.keys(versions).map((k) => (
              <option key={k} value={k}>
                {tr("Local ·")} {k}
              </option>
            ))}
          </select>
          <button
            onClick={() => {
              const rest = { ...versions };
              delete rest[library.selected!];
              update({ versions: rest, selected: Object.keys(rest)[0] });
            }}
          >
            {tr("Remove local copy")}
          </button>
        </div>
      )}
    </>
  );
}

export function Statement({
  problem,
  notes,
  scope,
  onTransferTests,
  library,
  update,
}: {
  problem: Problem;
  notes: () => void;
  scope: string;
  onTransferTests: (cases: Sample[]) => void;
  library: Library;
  update: (lib: Library) => boolean;
}) {
  const { contestId, index } = problem;
  const tr = useInterfaceText();
  const [attempt, retry] = useState(0);
  const [result, show] = useState<Availability>();
  useEffect(() => {
    let active = true;
    invoke<Availability>("statement", { contestId, index })
      .then((value) => {
        if (active) show(value);
      })
      .catch(() => {
        if (active) show({ status: "failed" });
      });
    return () => {
      active = false;
    };
  }, [contestId, index, attempt]);

  return (
    <article className="statement" aria-busy={!result}>
      <small>
        {[problem.rating ?? tr("Unrated"), ...(problem.tags ?? [])].join(" · ")}
      </small>
      {!result ? (
        <div role="status" className="statement-loading">
          {tr("Checking statement availability…")}
        </div>
      ) : result.status === "failed" ? (
        <div role="alert">
          <p>
            {tr("Couldn’t check statement availability in the desktop app.")}
          </p>
          <button
            onClick={() => {
              show(undefined);
              retry((n) => n + 1);
            }}
          >
            <RefreshCw />
            {tr("Retry")}
          </button>
        </div>
      ) : (
        <>
          {result.status === "unsupported" ? (
            <>
              <Suspense fallback={<p>{tr("Loading local copy…")}</p>}>
                <ClipboardStatement {...{ problem, scope, onTransferTests }} />
              </Suspense>
              <details open={library.selected ? true : undefined}>
                <summary>{tr("Files and Competitive Companion")}</summary>
                <ImportControls {...{ problem, library, update }} />
                {library.selected && (
                  <Suspense fallback={<p>{tr("Loading local copy…")}</p>}>
                    <Reader
                      key={library.selected}
                      item={library.versions[library.selected]}
                    />
                  </Suspense>
                )}
              </details>
              <OfficialLink url={result.url} />
            </>
          ) : (
            <p>{tr("Missing a valid contest ID or index.")}</p>
          )}
          <button onClick={notes}>{tr("View personal notes")}</button>
        </>
      )}
    </article>
  );
}
