# Forces architecture

## Implemented foundation

- The Tauri 2 main window loads bundled assets in release builds. The React shell uses semantic CSS, Lucide icons and the cache hook in src/state.ts. See [DESIGN.md](DESIGN.md). Only the local main window has the generated snapshot, synchronize, clear_catalog and helper permissions. No SQL, arbitrary network, file or shell bridge is exposed.
- Rust domain types keep only display fields. api.rs performs three fixed HTTPS reads with timeouts, disabled redirects, response limits and typed envelopes. The only identity is a validated current public handle. No authentication or session module runs. Future signed reads and web sessions, editor integration and execution remain separate trust boundaries.
- main.rs dispatches blocking operations off the UI thread. A database mutex rejects concurrent operations as busy. sync.rs sequences startup and manual refreshes and enforces 2.2 seconds of spacing, including a persisted deadline after completion. Throttle responses pause reads for at least 30 seconds or longer per Retry-After. The public client pools idle connections for 10 s. Each public GET has a 20 s connect and 60 s request timeout. One retry after 5 s is allowed for timeout, DNS failure or interrupted transfer through the same scheduler. The HTTP library’s implicit retries are disabled. Sync errors cross IPC and reach stderr as fixed codes with the method, numeric HTTP status if received, elapsed milliseconds, attempt count and a proxy environment flag. No response text or request URLs leave the adapter.
- store.rs owns bundled SQLite, exclusive locking, transactional schema migration and cache replacement. Unknown schema versions stop startup. One settings row selects the active profile and records global timing. Account and history writes commit separately. If history fails, the validated profile remains usable and the previous history timestamp remains visible. Each snapshot includes the full cached catalog in API order for local filtering and recommendations. The renderer pages filtered rows in groups of 50. This trades more startup memory for immediate searches. Optional tags default to an empty list for existing JSON rows. Observations are keyed by current handle and submission ID. Missing rows do not imply deletion. A renamed or recycled handle has no guaranteed identity continuity.
- On launch the renderer loads a snapshot, then requests Startup once if enabled and a profile exists. The native worker reads the active handle and its maximum submission ID under the database lock. It reads user.status in overlapping 20-row pages until the last ID is at or below that maximum or the API returns a short page. This tolerates a hidden boundary submission. With no cached submissions the scan runs to exhaustion and establishes full coverage. Otherwise it preserves the prior coverage and full-scan timestamp. Recent rejudges are upserted alongside new IDs. Only the fetched observations return over IPC for merging into the existing snapshot. A failed scan leaves the cache intact and reports through the footer and Settings. No profile or catalog request runs on startup.
- Each manual account refresh scans user.status in descending ID order with one-based offsets and up to 250 rows per request. Consecutive pages share one checked boundary ID. A short page ends the scan. After multiple pages the client rereads the first page, compares IDs and uses the newer verdicts. A missing boundary, changed head, invalid ordering or failed request aborts the scan before history writes. Retry manually. There is no server snapshot guarantee.
- SQLite v2 marks legacy history as partial. Only a successful scan commits observation upserts, the timestamp and the per-profile completion flag together. Earlier observations absent from a later response remain cached. Full scans favor rejudge coverage over incremental speed. Native staging, IPC snapshots and analytics memory scale with history size. The shared request budget applies to every page.
- src/practice.ts derives metrics from all cached observations by ID. Personal data uses versioned WebKit localStorage keys scoped to the lowercased current handle or a separate guest key. Theme and editor preferences are shared. Problem identity uses contest ID and index with a name fallback for missing contest IDs. Renames and handle reuse can affect continuity. Synchronous journal writes favor simple persistence for modest personal collections. Large drafts can cause latency or quota errors. The renderer reports failed writes. This is separate from the public cache and provides no authentication or backup.
- The workspace uses plain text only. It displays a selectable contest problem address when an ID exists. Route availability is unverified. CodeMirror loads from a bundled chunk. No page load, remote HTML or draft-to-verdict linkage.
- [Phase 5 event and execution boundaries](docs/PHASE5.md) cover the typed in-process event bus, opt-in WakaTime helper and explicit sandboxed local tests. Rust embeds both Python adapters and runs them off the UI thread. Catalog purge is transactional and preserves the scheduler deadline.
- System close ends the single-window app. No background service or periodic polling. All later design notes below are provisional, including automatic scheduling, richer history and recovery.

## Earlier design and remaining constraints

Production choices remain provisional after the [Phase 1 experiments](docs/research/POC_RESULTS.md). Start from the [Phase 0 decision](docs/research/FEASIBILITY.md). Codeforces remains the sole authority for remote judging. Forces is a local desktop client without a hosted intermediary.

## Phase 1 constraints

- Keep one anonymous API scheduler in the native core. The experimental Python client serializes a single process. Add deduplication, persistent coverage and stale observations before relying on it for history.
- A public handle and a local identity confirmation cannot authorize a send. Keep website cookies in the browser. Secret Service passed a session-only test for possible future signed reads. Keep those credentials separate.
- Keep the receipt ledger independent of caches. Record the UTF-8 revision digest before handoff and require explicit ID selection with matching party, problem, mode and language. Never infer a send from a recent result. Retain the raw testset and provisional status.
- Treat the typed import as an offline experiment. Live content and submission need sanctioned interfaces to satisfy the product goal. Browser handoff remains a fallback subject to a scope decision.
- Consider transient systemd user services for job cgroups with bubblewrap inside them. Report supervisor stop reason separately from launcher exit code. Require enforced controllers, verified cleanup and distro tests before enabling Run.

## Components and trust boundaries

|Boundary|Responsibilities|Prohibited coupling|
|---|---|---|
|Bundled React, TypeScript, Tailwind, shadcn/ui and Monaco|Render typed data and escaped text, edit files, request explicit actions, show coverage and stale states|No credentials, arbitrary HTML, shell, direct SQL or arbitrary network proxy|
|Tauri 2 Rust core|Validate window identity and parameters, own file grants, schedule requests, reconcile attempts, publish bounded events|No general-purpose privileged command exposed to pages|
|Public Codeforces adapter|Fixed HTTPS methods, schema decoding, redacted diagnostics and backpressure|No website cookies, no submission POST|
|Local repositories|SQLite migrations and queries, user-selected files for source and cases|No secret or raw remote HTML storage|
|Runner supervisor|Explicit isolated build and execution jobs, bounded pipes, cancellation and cleanup|No access to app data, network or credentials|
|Official page handoff|Validated external links and manual return. Future embedded adapter isolated behind a disabled capability|No session copying, automatic actions or assumption of receipt|
|Optional services|Later signed reads via native keyring and separately consented WakaTime helper|No dependency of public browsing on either service|

UI requests should express intent, such as listing problems with bounded filters, saving a granted draft or refreshing an observed submission. Return structured states such as offline, stale, access denied, unresolved and unsupported. A website change must leave public sync, drafts and local checks usable. Keep remote content out of the trusted renderer even if an embedded window becomes viable.

## Local data and synchronization

All intervals are provisional defaults to tune from measurements.

|SQLite records|Identity and update strategy|
|---|---|
|Catalog, statistics and contest summaries|Scope by origin, set, locale, contest ID and string index. Stage full catalog every 24 h when active and atomically swap after validating. Refresh visible schedule roughly hourly, nearer an event only on demand.|
|Tracked profiles and rating events|Local UUID, canonical handle, optional aliases and rating event by contest. Refresh active profile after 30 min and rating history after 6 h or on explicit request. Never silently merge renamed handles.|
|Visible submissions and party associations|Origin, visibility scope and ID, with account associations for teams. Store judging facts and observation time. Derive progress by problem and participation mode, count qualifying OK once and separate provisional results.|
|Local attempt ledger and settings|Local UUID, revision digest, target, state, optional linked ID, selected runtime and preferences. Keep separate from discardable caches. No automatic resend.|
|Sync metadata|Last successful read, newest seen ID, oldest covered boundary, incomplete ranges, schema version and backoff. No signed queries. |

1. Read local data immediately and display freshness. Coalesce identical requests by method, normalized filters, locale and access scope. Enforce one shared [API scheduler](docs/research/CODEFORCES_API.md). Repeated refresh clicks join existing work. No polling inactive profiles.
2. On foreground refresh, read recent history if older than five minutes. Start with 50 rows, repeat with overlap until a previously covered range is reached. For backfill, use one-based offsets with overlap and deduplicate by ID. Recheck the head after paging because insertions move offsets. Record gaps on interruption. Revisit unresolved IDs, periodically reconcile older pages on demand and never delete a result solely because it disappeared. [Pending submissions](docs/research/SUBMISSION_WORKFLOW.md) get priority.
3. For transient read failures use exponential delay starting at 5 s with jitter and a 5 min cap, respecting longer Retry-After and the global minimum. After repeated failures pause until user refresh or connectivity change. Throttling cools down all reads. Validation errors, access denials and challenges stop the affected operation. Preserve last good data and avoid charging background retries to a disconnected user.
4. Offline, support cached browsing, drafts and validated local tools. Never queue a submission. Reconnect gradually, prioritizing visible data. Offer per-profile removal and separate cache purge.
5. Version migrations, test upgrades on copies, back up durable records before change and migrate transactionally. On failed [integrity checks](https://sqlite.org/pragma.html), close the database, quarantine it and related sidecars privately, rebuild disposable records and restore durable state only from verified backups. On unknown schema open read-only or stop. Never overwrite source files. If attempt history is lost, require manual review before any new handoff.

See [security boundaries](docs/research/SECURITY.md) and [Linux deployment](docs/research/LINUX_COMPATIBILITY.md).
