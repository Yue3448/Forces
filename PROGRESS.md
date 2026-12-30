# Project status · 2026-12-30

## Phase 5 · Public sync reliability

[Investigation and limits](docs/CONNECTIVITY.md). The old 8 s connect deadline was shorter than an observed 16.1 s TLS setup interval on the desktop history path. A controlled 10 s resolver delay also reproduced Offline. The prior error mapping discarded the exact cause of the original incident. Public reads now share a native client, allow 20 s to connect and 60 s per request, and retry selected transient failures once through the existing scheduler. Added Sync all, a last-operation indicator, dismissible cache-aware errors and sanitized diagnostics under Settings → Integrations. No change to public access scope or TLS verification.

**Arch checks.** Real curl profile request returned HTTP 200. Native sync with connection reuse loaded the requested profile, 50 recent submissions and 11,652 problems in 5.48 s. Tested release onboarding and Sync all with temporary WebKitGTK dependencies, private Xvfb and isolated storage. Reopened the populated cache with a refused loopback HTTPS proxy. Settings showed the affected method, proxy failure and one attempt. Verified unchanged profile, history and catalog timestamps and counts. No user database edits or system network changes.

Optimized Tauri --no-bundle build, TypeScript, Vite, ESLint, Prettier, rustfmt, Clippy, 10 Vitest, 8 offline Rust, one opt-in Rust network check and 4 Python tests passed. Four host Python checks skipped. No signed reads, website sessions or submission actions. No distribution or push.

## Phase 5 · Integrations, settings and extensibility

Implemented the [Phase 5 design and technical record](docs/PHASE5.md), seven persistent settings categories, About and credits, keyboard conflict checks, internal events, opt-in WakaTime and local Python and Kotlin adapters. CodeMirror ships with the release. Codeforces remains the sole official judge. Rechecked the [introduction](https://codeforces.com/apiHelp), [methods](https://codeforces.com/apiHelp/methods), [objects](https://codeforces.com/apiHelp/objects), [crawler rules](https://codeforces.com/robots.txt) and [terms](https://codeforces.com/terms) on 2026-12-30. [General](https://codeforces.com/blog/entry/4088) and [AI](https://codeforces.com/blog/entry/133941) round articles were inaccessible again. No round targeted, website automation, login, live submission, new Codeforces access or external inquiry. Phase 3 remains blocked.

**Arch verification.** Optimized Tauri --no-bundle build, TypeScript, Vite, ESLint, Prettier, rustfmt, Clippy, 9 Vitest tests, 6 Rust tests, 7 new Python helper tests and 11 earlier Python tests passed. Skipped the public network test, four legacy host sandbox cases and the new installed Kotlin case. Used the Phase 2 temporary WebKitGTK dependency setup, private Xvfb and a copy of the synthetic cache. Checked light and dark Workspace, Python and Kotlin highlighting, explicit save, settings, About, footer navigation and restart persistence of the startup page, draft, language, wrap and minimap. Initial Python discovery failed because the temporary namespace mapped root to the overflow UID. The service now checks ownership on the host before launching bubblewrap. Retested the release and got 54 from a Python arithmetic case.

**CLI verification.** Checked official v2.28.5 Linux amd64 against the published SHA-256. With networking isolated and synthetic configuration, observed Kotlin metadata at a loopback server from the release editor. Disabled tracking and edited again with no further request. Separately confirmed the write flag and custom project. A refused endpoint produced exit 102 and an offline queue. A simulated secret lookup with an ephemeral random value reached offline storage with no key found in generated files. No live WakaTime account, real key, keyring provisioning, dashboard launch or installer UI test. Shared configuration and already queued activity remain under CLI control.

**Runner limits.** Verified host controller checks, input and separate output, network denial, hidden home, output overflow, descendant timeout and cgroup disappearance after forced supervisor loss. An earlier sandbox harness with checksum-verified extracted Arch Kotlin 2.4.21 and OpenJDK 21 packages compiled and ran a synthetic Kotlin case in separate stages. The host lacks installed Java and Kotlin. The final root-owned toolchain path remains unverified end to end. No stock Ubuntu, native Wayland, hostile-code assurance, full controller stress or language-server integration. Run only personal code. No packages published.

## Phase 4 · Desktop design and local practice

Implemented the [design system](DESIGN.md), Home, catalog filters and keyboard navigation, observed analytics, Notebook and a resizable local text workspace. Existing public requests, timing, manual refresh and access boundaries remain unchanged. The cache retains topic tags on refresh. WebKit storage holds personal work separately from observations.

Rechecked the [API introduction](https://codeforces.com/apiHelp), [objects](https://codeforces.com/apiHelp/objects), [methods](https://codeforces.com/apiHelp/methods), [terms](https://codeforces.com/terms) and [crawler directives](https://codeforces.com/robots.txt) on 2026-12-30. The two round rule pages linked below remained inaccessible. No new remote workflow, website automation, login, live submission or inquiry.

**Verification on Arch Linux.** Production Tauri build with --no-bundle, TypeScript, Vite, ESLint, Prettier, rustfmt, Clippy, 5 Vitest, 6 Rust and 11 Python tests passed. Skipped the opt-in network test and four host runner checks. Inspected release WebKitGTK screenshots on a private Xvfb display at 1366×768 and 1920×1080 with a synthetic SQLite cache. Checked dark onboarding with empty storage, populated Home, keyboard search and row navigation, command palette, light theme, Analytics, Focus Mode, draft input, pointer resizing, local comparison disclosure and Notebook. Reopened the app and verified theme, split, draft, bookmark and revision persistence.

**Limits.** No live refresh retest, assistive technology audit, native Wayland or Ubuntu check. Analytics describe a partial sample across participation modes. Phase 3 remains blocked. Statement text is user entered, local tests only compare pasted output, and submission stays manual outside the app. No automated execution, authenticated integration or draft attribution.

## Phase 3 · Stopped before implementation

The first blocked step is reading a complete problem inside Forces. The [API introduction](https://codeforces.com/apiHelp), [method catalog](https://codeforces.com/apiHelp/methods) and [object definitions](https://codeforces.com/apiHelp/objects) reviewed on 2026-12-30 describe problem metadata and visible submissions. I found no documented statement body, website login exchange or solution submission method. The existing Rust adapter reads only `user.info`, `problemset.problems` and `user.status`. A history entry cannot establish which draft was sent.

The [terms](https://codeforces.com/terms) and [crawler directives](https://codeforces.com/robots.txt) did not establish permission for extraction or embedded submission. Crawler exclusions include login and submission routes. The reader could not open the [general round rules](https://codeforces.com/blog/entry/4088) or [AI rules](https://codeforces.com/blog/entry/133941). No round was targeted.

The [prior experiments](docs/research/POC_RESULTS.md) used synthetic statements, a local Chromium session and a simulated handoff. They left production runner isolation partially verified. Under the requested stop condition, no application changes were made, including independent filter, history or editor work. No website fallback, login, real submission or external inquiry. See [requirements to resume](ROADMAP.md). The requested DESIGN.md was absent from the checkout and available Git history.

**Baseline verification.** ESLint, rustfmt, 2 Vitest tests, 5 Rust tests and 11 Python tests passed. Skipped the opt-in network test and four host runner tests. The production Tauri build with `--no-bundle` passed using the local Arch libraries described below, including TypeScript and Vite checks. The blocked workflow could not be tested end to end or manually.

## Phase 2 · Desktop foundation

**Phase 2 desktop foundation implemented.** The authorized scope covers public reads and local caching. The [Phase 1 results](docs/research/POC_RESULTS.md) and [Phase 0 feasibility decision](docs/research/FEASIBILITY.md) still apply to the broader workflow. See [build instructions](README.md), [architecture](ARCHITECTURE.md) and [roadmap](ROADMAP.md).

## Evidence

- Rechecked the [API introduction](https://codeforces.com/apiHelp), [methods](https://codeforces.com/apiHelp/methods), [objects](https://codeforces.com/apiHelp/objects), [terms](https://codeforces.com/terms) and [crawler directives](https://codeforces.com/robots.txt). The reader could not access the [general round rules](https://codeforces.com/blog/entry/4088) or [AI rules](https://codeforces.com/blog/entry/133941). No round participation, website automation, login, solution submission or inquiry.
- Anonymous Rust smoke test and release onboarding both retrieved a real public profile, 11,652 problems and 50 visible submissions. Intermittent transport timeouts occurred. The app displayed a connection error and manual retry succeeded. No development handle is configured in the project.
- Arch x86_64 release opened without a server on XWayland. Checked onboarding, navigation and persisted profile, catalog and history on a private Xvfb display. The first forced X window destruction produced a GDK error. Reopening recovered the data, and a standard WM_DELETE_WINDOW close exited cleanly.
- This host lacked system WebKitGTK and sudo required a password. Used locally extracted Arch dependencies including WebKitGTK 2.54.4 verified against pacman SHA-256 values, with a temporary read-only /usr overlay for helper discovery. A first namespace lacked device nodes and JavaScriptCore crashed. Restoring normal device nodes fixed startup. No system packages changed. These local test files are excluded from Git. The normal executable requires distro runtime libraries.
- Verified offline npm ci from the lockfile, optimized Tauri build, TypeScript build, ESLint, Prettier, two Vitest tests, rustfmt, Clippy, five offline Rust tests and one separate opt-in public smoke test. Phase 1 offline suite passed 11 tests with four host-only checks skipped.

## Limits

Ubuntu and native Wayland remain unverified. No distribution or clean-machine install tested. This version tracks current handles only and checks the latest 50 public submissions per refresh. Full backfill, automated freshness checks, profile deletion controls and richer recovery remain deferred. No signed reads, web sessions, statements, editor or runner. No packages published.
