import { invoke } from "@tauri-apps/api/core";
import { Copy, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import type { Problem } from "./state";

type Availability =
  | { status: "unsupported"; url: string }
  | { status: "missingIdentity" }
  | { status: "failed" };

function OfficialLink({ url }: { url: string }) {
  const [message, report] = useState("");
  return (
    <div className="official-link">
      <input
        aria-label="Official problem URL"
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
        Copy Codeforces link
      </button>
      <small role="status">{message}</small>
    </div>
  );
}

export function Statement({
  problem,
  notes,
}: {
  problem: Problem;
  notes: () => void;
}) {
  const { contestId, index } = problem;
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
        {[problem.rating ?? "Unrated", ...(problem.tags ?? [])].join(" · ")}
      </small>
      {!result ? (
        <div role="status" className="statement-loading">
          Checking statement availability…
        </div>
      ) : result.status === "failed" ? (
        <div role="alert">
          <p>Couldn’t check statement availability in the desktop app.</p>
          <button
            onClick={() => {
              show(undefined);
              retry((n) => n + 1);
            }}
          >
            <RefreshCw />
            Retry
          </button>
        </div>
      ) : (
        <>
          <h3>Official statement unavailable</h3>
          <p>
            {result.status === "missingIdentity"
              ? "This problem has no verified contest ID and index for a public link."
              : "The Codeforces API provides problem details without the statement or samples. Forces can’t import them from the website."}
          </p>
          <button onClick={notes}>View personal notes</button>
          {result.status === "unsupported" && <OfficialLink url={result.url} />}
        </>
      )}
    </article>
  );
}
