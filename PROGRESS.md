# Project status · 2027-01-01

## Phase 5 · Local test suites · 2027-01-01

Added [bounded test suites](docs/tasks/002-test-runner.md) with live results, cancellation, retry, personal case storage and explicit comparison modes. [D005](docs/DECISIONS.md#d005--one-isolated-test-suite-per-explicit-run) records the isolation and result policy. The [runtime picker](docs/tasks/003-language-selector.md) restricts execution to supported local profiles.

**Checks.** Passed 91 frontend tests, lint, formatting, TypeScript, Vite, Clippy, 25 offline Rust tests plus one host cancellation test, 13 Python tests and the optimized Tauri build. Verified three synthetic Python cases in the desktop app under Xvfb with English and Russian UI. Live API and Kotlin host tests stayed off. PyPy and Kotlin suite handling used fixtures. No installation or release.

## Phase 5 · Editor navigation and feedback · 2027-01-01

Implemented [editor improvements](docs/tasks/001-editor.md) based on the [workflow study](docs/research/EDITOR_AND_TESTS.md). Added CodeMirror search and lint packages, explicit Python and Kotlin snippets, Python syntax hints, traceback navigation and bounded Replace all. Existing completion acceptance rules remain unchanged.

**Checks.** All 82 frontend tests, lint, formatting, TypeScript and production build passed. System WebKitGTK was missing. Rebuilt Tauri with --no-bundle using the existing extracted work/sys libraries. Tested the editor in isolation with synthetic input in Chromium and WebKitGTK on Xvfb. No full desktop walkthrough, installation, package publication or live Codeforces check.

## Phase 5 · Language icons and compiler/interpreter picker · 2027-01-01

Replaced the Workspace draft language native `<select>` with a custom scrollable picker displaying bundled SVG logos for 17 Codeforces languages (Python, C++, C, Kotlin, Java, C#, Rust, Go, JavaScript, Ruby, PHP, Haskell, OCaml, Pascal, Scala, D, Perl) and reused it in `Settings → Languages` restricted to local languages (`Python`, `Kotlin`). Added an adjacent Codeforces-style compiler/interpreter dropdown with **icons only on programming languages** (no logo icons on compiler/interpreter rows or trigger). See [003 · Language selector](docs/tasks/003-language-selector.md).

- Added 17 language SVGs under `src/assets/languages/` (removed `pypy.svg`), expanded `src/code-language.ts` and `src/code-language-picker.tsx`, added scrollable max-height styling and Russian translations, and added `.code-picker-menu` to the Focus Mode `Escape` guard in `src/main.tsx`.
- Persisted `targetLanguage` and `runtime` per draft in `Entry` while keeping `Entry.language` strictly `"Python" | "Kotlin"` for editor, runner and WakaTime compatibility. Extended `src-tauri/runner.py` read-only discovery with `pypy` (`pypy3`) using existing `ROOTS` and rejected missing `pypy3` without falling back to CPython.

**Checks.** Passed Prettier check and ESLint on touched picker/workspace/settings/state/style/translation files, 9/9 Vitest tests in `src/code-language-picker.test.tsx` (including zero `<img>` checks inside `RuntimePicker`), and visual inspection of all 17 rendered SVGs. `tsc --noEmit` showed 0 errors in picker files and 2 external errors for `./test-panel` from concurrent work left untouched.

**Limits.** Full `vite build`, Tauri rebuild and reinstall were paused for this expanded update because `src/workspace.tsx` references `./test-panel` from concurrent work in progress. Local execution remains Python 3 / PyPy 3 / Kotlin JVM only (no `/opt/pypy3` root). `TestPanel` should guard `!runtime.localRunnable` once merged.

## Shared agent context · 2027-01-01

Moved [architecture](docs/ARCHITECTURE.md) and [roadmap](docs/ROADMAP.md) into docs. Added [shared handoff rules](AGENTS.md), the [Antigravity entry point](GEMINI.md), a [decision log](docs/DECISIONS.md) and task records for the [editor](docs/tasks/001-editor.md) and [local runner](docs/tasks/002-test-runner.md). The records include the focused checks and remaining desktop and sandbox verification. Application behavior is unchanged.

## Phase 5 · Forces 0.2.2 release packages · 2027-01-01

Published [Forces 0.2.2](https://github.com/Yue3448/Forces/releases/tag/v0.2.2) (tag `v0.2.2`, commit `bd4f9cc`) as Latest with `forces-x86_64.pkg.tar.zst`, `forces-amd64.deb` and `SHA256SUMS-linux` built by [GitHub Actions run 53153765403](https://github.com/Yue3448/Forces/actions/runs/53153765403) (Arch 6m0s, Debian 13 5m7s, publish 16s). Bumped version to `0.2.2` across `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`, `packaging/linux/PKGBUILD`, `docs/LINUX_DESKTOP.md` and `src-tauri/waka.py`.

**Checks.** Pre-tag offline checks passed: 4 Python helper tests (4 host-only skipped), ESLint, 67 Vitest tests, Prettier, TypeScript (`tsc --noEmit`), Vite production build, `cargo fmt --check`, `cargo clippy --locked --all-targets -- -D warnings` and 23 offline Rust tests (1 opt-in live test skipped). Downloaded both published packages and `SHA256SUMS-linux`; both checksums passed (`forces-x86_64.pkg.tar.zst`: `54e77dd5...`, `forces-amd64.deb`: `a243c605...`). Checked Arch `.PKGINFO` (`0.2.2-1`, `openssl>=4`) and Debian `control` (`0.2.2-1`, `amd64`, `libssl3t64`).

**Limits.** Full system installs, upgrades and Xvfb smoke launches of the `0.2.2` release packages were not rerun in this turn.

## Phase 5 · Layout-safe Ctrl+Z and collapsible sidebar · 2027-01-01

- Added a `Prec.low` `event.code`-based fallback handler in [src/editor.tsx](src/editor.tsx) alongside CodeMirror's `historyKeymap` so `Ctrl+Z` (undo), `Ctrl+Shift+Z` and `Ctrl+Y` (redo) work reliably across Latin and Cyrillic keyboard layouts (including when `keyCode === 0`).
- Added a collapsible left navigation sidebar in [src/main.tsx](src/main.tsx), [src/brand.tsx](src/brand.tsx) and [src/style.css](src/style.css): 212 px expanded (218 px on wide screens), 56 px collapsed with centered icons, hidden labels, preserved active highlighting, hover tooltips and `aria-label`s, a compact toggle button (`PanelLeftClose`/`PanelLeftOpen`), a 180 ms width/padding transition (respecting `prefers-reduced-motion`), and `data-sidebar-collapsed` persistence in `Preferences`. Toggling never unmounts the workspace or CodeMirror view, preserving drafts, cursor and undo history.
- Added `Sidebar: "Ctrl+B"` to `bindings` and `event.code` fallback to `chord()` in [src/integrations.ts](src/integrations.ts) (so `Ctrl+B` and other shortcuts work on Russian layouts), merging `bindings` with stored keys on load. Added Russian translations in [src/russian.ts](src/russian.ts).

**Checks.** Passed Prettier, 67 Vitest tests (9 files, including mounted `<Editor />` undo/redo checks across EN/RU layouts and `chord()`/`conflict()` checks for `Ctrl+B` and `Ctrl+Z`), ESLint, TypeScript (`tsc --noEmit`) and Vite production build (`dist/assets/editor-ByE1K1fk.js`, 155.64 kB gzip). No Rust changes were made.

**Limits.** Native Tauri/WebKitGTK visual verification and desktop binary rebuild were not rerun in this turn.

## Phase 5 · Non-intrusive CodeMirror 6 autocompletion · 2027-01-01

Tightened CodeMirror 6 completion and pair-closing so normal typing is never interrupted:

- Replaced `@codemirror/lang-python`'s `python()` bundle (which registered `globalCompletion` with multiline snippets for `def`, `for`, `while`, `try`, `if`, `class`, `import` and `from`) with `new LanguageSupport(pythonLanguage)` plus plain identifier-only Python keywords, built-in globals/functions and `localCompletionSource`, and plain Kotlin keywords with `completeAnyWord`.
- Disabled snippet completion registration and `snippetKeymap`, set `snippets` default to `false` (preserving saved templates and settings UI), and kept no AI or ghost-text completion.
- Configured native `autocompletion` with `defaultKeymap: false`, `activateOnTypingDelay: 300`, a 2-character automatic activation threshold (`withMinLength`, bypassed by manual `Ctrl+Space` while still skipping comments and ordinary strings), and a `Prec.highest` keymap binding only `Ctrl-Space`, `Escape`, `ArrowUp`/`ArrowDown`, `PageUp`/`PageDown` and `Tab` (`acceptCompletion`).
- Added `indentWithTab` so `Tab` indents (and `Shift+Tab` outdents) whenever no completion is active. `Enter` always inserts a newline, `Space` always inserts a space, `Escape` dismisses the popup, and punctuation never accepts a completion.
- Restricted automatic pair completion exclusively to `()`, `[]`, `{}`, `''` and `""` (removed Python/Kotlin triple quotes and Kotlin backticks) while preserving `bracketMatching`, rainbow brackets, syntax highlighting, WakaTime, autosave, scaling and other editor settings.
- Updated Settings → Editor hints and Russian localization.

**Checks.** Passed 62 Vitest tests (9 files, including 20 editor tests covering the 2-char/300ms popup threshold, backspace close, `Ctrl+Space` manual activation, identifier-only Python keywords/locals/built-ins, disabled snippet expansion, `Enter`/`Space`/`Escape`/punctuation handling, `Tab`/`Shift+Tab` indentation, comment/string exclusions and exclusive pair completion), ESLint, Prettier, TypeScript (`tsc --noEmit`) and Vite production build (`dist/assets/editor-BPMo754I.js`, 155.53 kB gzip). No Rust changes were made.

**Limits.** Native Tauri/WebKitGTK runtime launch and mouse-click popup acceptance were not manually exercised in this turn; verification ran in Vitest (jsdom), ESLint, Prettier, TypeScript and Vite production bundling.

## Phase 5 · CodeMirror 6 editor improvements · 2027-01-01

Upgraded the existing CodeMirror 6 workspace editor (`src/editor.tsx`, `src/editor-config.ts`, `src/editor-extensions.ts`, `src/editor-search.ts`, `src/editor-snippets.tsx`) without rewriting the architecture, adding external dependencies or touching the Rust backend. Reconfigured all settings via seven CodeMirror Compartments so toggling options preserves undo history, cursor position and drafts. Preserved WakaTime hooks, autosave, local test execution and independent scaling.

Implemented native bracket/quote auto-closing (`closeBrackets`, independent toggles for brackets vs quotes, Kotlin backticks, Python triple quotes and string prefixes) with comment/escape/string guards, native `bracketMatching`, syntax-tree-aware Rosé Pine rainbow brackets (handling Python f-string replacements and Kotlin `StreamLanguage` strings/comments, with restrained wavy underlines for unmatched brackets), indentation guides with an active block guide via CodeMirror `layer()`, native folding (`codeFolding`, `foldGutter`, `foldKeymap`), editing commands (indent/outdent, comments, move/duplicate line, multi-cursor), non-AI autocompletion (Python `localCompletionSource`, `globalCompletion`, keywords and Kotlin keyword/word completion), configurable competitive programming snippets (6 built-in Python I/O templates plus custom create/edit/toggle/delete manager), a native `showPanel` Find & Replace widget (`Ctrl+F` / `Ctrl+H`), organized Settings → Editor sections with a scoped Restore defaults action, a lightweight `LanguageToolProvider` interface, rounded dark/light styling and Russian localization.

**Checks.** Passed 55 Vitest tests (9 files, including 13 new editor tests covering preference migration, snippets, rainbow brackets across Python/f-strings/unmatched/Kotlin, auto-close guards, wrapping, independent toggles, Kotlin backticks, search/regex, undo preservation via compartments and Russian snippet manager rendering), ESLint, Prettier, TypeScript (`tsc --noEmit`) and Vite production build (`dist/assets/editor-*.js`, 156.90 kB gzip). No Rust changes were made.

**Limits.** Ruff linting/formatting, external subprocess management, the Problems panel and multi-language LSP integration (Pyright/basedpyright, clangd, rust-analyzer, Kotlin) are deferred to a separate phase. Native Tauri/WebKitGTK runtime launch and visual inspection on Xvfb/Wayland were not rerun in this turn; verification used Vitest (jsdom), ESLint, TypeScript and Vite production bundling. Kotlin uses CodeMirror `StreamLanguage` rather than a full AST parser. `@codemirror/search` is not installed, so Find & Replace uses a minimal native `showPanel` implementation. Rainbow bracket scanning skips documents larger than 200,000 characters.

## Phase 5 · Local clipboard inspection · 2027-01-01

Moved [clipboard diagnostics](docs/research/PROBLEM_RETRIEVAL.md#local-clipboard-inspector--2027-01-01) into Workspace → Statement and removed the separate Python utility. The main window requests four allowlisted text targets on demand. Browser snapshots stay in the dialog and bypass import and persistence. The earlier synthetic Firefox and Chromium target comparison remains documented.

**Checks.** Passed 42 frontend and 23 offline Rust tests, ESLint, TypeScript and the optimized Tauri build with `--no-bundle`. The live API test stayed disabled. Used an isolated Xvfb guest and a synthetic GTK clipboard owner to verify no payload requests on opening, then plain text, HTML source, marker counts and closing in the desktop app. No live Codeforces or Wayland clipboard check.

## Phase 5 · Contextual math review · 2027-01-01

[Browser findings and limits](docs/research/PROBLEM_RETRIEVAL.md#contextual-clipboard-math--2027-01-01) cover synthetic Firefox and Chromium copies. Added semantic script extraction before Markdown, per-import sequence and array context, and optional English and Russian review of ambiguous expressions. Existing Markdown and recovery copies stay in place until the user saves changes. No website integration changes or live statement checks.

**Checks.** Passed 40 Vitest tests including mounted KaTeX and review controls, 22 offline Rust tests, ESLint, Prettier and the optimized Tauri build with `--no-bundle` including TypeScript and Vite. Skipped the opt-in live API test.

## Phase 5 · Clipboard math and recovery · 2027-01-01

Improved [formula extraction and Markdown boundaries](docs/research/PROBLEM_RETRIEVAL.md#clipboard-math-follow-up--2027-01-01). Added conservative prose normalization and localized source, original and reprocessing controls with confirmation before replacement. SQLite migration 004 adds sanitized HTML for new imports. Plain input keeps its original text. Existing copies have no historical HTML to recover. Unmarked code and ambiguous scripts need review. No website integration changes.

**Checks.** Passed 32 Vitest and 22 offline Rust tests, ESLint, Prettier, cargo fmt and the optimized Tauri build with `--no-bundle` including TypeScript and Vite. Skipped the opt-in live API test. Listed Wayland clipboard targets without reading the selection. Exercised synthetic GTK clipboard import on Arch with Xvfb, WebKitGTK 2.54.4, isolated guest data and a dead HTTPS proxy. Verified HTML preference, local formula rendering, malformed TeX fallback, saved sample display, reprocessing, cancellation of replacement and read-only recovery. Checked dark at 100% and light at 200% statement scale with a horizontally overflowing summation. No live statement or browser-specific fidelity test.

## Phase 5 · UI scaling and workspace zoom · 2027-01-01

Added [independent scaling](DESIGN.md#scaling-and-readability) to Appearance and Workspace in English and Russian. Kept the shipped CodeMirror 6 editor and its 15px default by request. The main window gains only the [Tauri webview zoom permission](https://v2.tauri.app/reference/javascript/api/namespacewebview/#setzoom). Checked Tauri 2.13.1 and the local Wry WebKitGTK backend on 2027-01-01. It calls WebKit’s page zoom API. The reader and editor use their own text sizes within that page.

**Checks.** Built the optimized Tauri application with `--no-bundle` including TypeScript and Vite. Passed ESLint, Prettier, 26 Vitest and 22 offline Rust tests. Skipped the opt-in live API test. Used isolated guest storage and synthetic text on Arch with WebKitGTK 2.54.4. Checked 1366×768 and 1920×1080 windows on Xvfb, including Russian labels, command palette, Focus Mode, Shift-plus, global keypad add/subtract, reset, panel Ctrl+wheel, sliders, scrolling, selection, undo and pointer/keyboard split resizing. Confirmed 175% interface, 200% statement and 32px editor settings after restart and checked the shared reset. Also exercised global and editor shortcuts with simulated 2× GTK scaling (2732×1536 pixels) and nested Niri Wayland (720×768 window).

**Limits.** No physical high-DPI, fractional scaling, mixed-monitor or independent desktop compositor tests. Native popup and tooltip sizing depends on GTK. Ctrl+Alt+keypad add left the size unchanged in one Xvfb Focus Mode check. The main keyboard Ctrl+Alt+equals worked in Workspace. Desktop shortcuts may consume combinations before WebKit receives them. No autocomplete extension is enabled in Forces, so suggestion popups were not exercised.

## Phase 5 · Automatic Linux release packages

Added [release automation](docs/LINUX_DESKTOP.md#release-automation) and permanent download names to v0.2.0 while preserving its original assets. Downloaded both packages through the README Latest links and verified byte equality and SHA-256. A new release marked Latest can have missing links until its build finishes.

[Manual GitHub Actions run](https://github.com/Yue3448/Forces/actions/runs/53134551030) built both packages from 38ce140. Downloaded the artifacts, checked package metadata, launchers, seven icons, notices and OpenSSL versions, then opened both extracted executables to guest Home on Xvfb with Arch and Debian 13 libraries respectively. The manual run skipped publication by design. No new release or system installation. Passed actionlint, ESLint, TypeScript, Vite and 22 Vitest tests. Subsequently tested prerelease version conversion locally with vercmp and dpkg. The live release upload step remains untested.

## Phase 5 · Linux downloads

Approved [Forces 0.2.0](https://github.com/Yue3448/Forces/releases/tag/v0.2.0) for GitHub Releases with Arch x86_64 revision 2, Debian 13 amd64 revision 1 and SHA256SUMS. The application source matches 9b07365. The packages include third-party notices. The Arch build requires OpenSSL 4. The earlier Arch-generated Debian test archive linked to OpenSSL 4 despite declaring OpenSSL 3. Rebuilt on Arch against Debian 13 OpenSSL headers and libraries and packaged with Debian dpkg-deb. Verified Debian archive signatures and package hashes. Used makepkg --nodeps with privately extracted Arch WebKitGTK and an isolated package database.

Checked ELF dependencies and relocations for both targets, compared the launchers and seven icons, and opened both extracted packages to guest Home on Xvfb. The Debian check used an isolated filesystem populated with Debian 13 libraries on the Arch kernel. No system installation, clean Debian machine, Ubuntu or upgrade test. Passed 22 Vitest and 22 offline Rust tests. Skipped the opt-in public API test.

## Phase 5 · Installed clipboard release · 2026-12-31

Updated the user-local Arch installation to the release built from e8de45c. Confirmed byte-for-byte equality with the optimized executable. Launched the installed desktop entry through gtk-launch and verified the Forces window on Niri/Wayland belonged to the installed executable. Desktop validation passed with the existing multiple-category hint.

## Phase 5 · Clipboard statement import

Workspace now accepts an explicit paste, previews editable Markdown and saves the selected language version in SQLite schema 3. Reviewed sample pairs open in Local test with personal cases retained. [User workflow](README.md#read-a-local-statement-and-run-samples) · [format decisions and limitations](docs/research/PROBLEM_RETRIEVAL.md#manual-clipboard-import--2026-12-31).

**Arch desktop checks.** Ran the standalone release against isolated guest storage and synthetic clipboard owners. On private X11 (Xvfb), the owner received zero payload requests on opening Workspace, then one HTML request after Ctrl+Shift+V with both HTML and text available. Verified Markdown editing, exact clipboard copy, offline restart, sample correction and transfer, plain-only re-import via the button and cancellation. The saved journal retained the original notes, draft and personal case. Checked a Russian interface displaying an English copy, cancelling the delete dialog, then confirming removal. A private default HTTPS handler received exactly the selected problem URL. On a nested Niri Wayland session the release previewed a synthetic HTML offer from wl-copy.

**Automated checks.** Passed 22 Vitest tests, 22 offline Rust tests, three Python reader tests, ESLint, Prettier, rustfmt, Clippy, TypeScript, Vite and the optimized Tauri build with `--no-bundle`. The SQLite test migrates a v2 database, edits and reopens it, checks the original text, dates, URL, language and profile isolation, and deletes one version. Skipped the opt-in public API test.

**Limits.** Ubuntu, physical X11, browser-specific selections and live problem fidelity remain unverified. Clipboard sources can lose notation or diagram information before Forces receives them. A reviewed local test is a temporary working copy. A saved statement and its Markdown edits reopen offline. Codeforces integration and submission gates remain as recorded in the roadmap.

## Phase 5 · Interface language

Settings → General now offers English and Русский through a [bundled language registry](src/languages.ts). The interface preference persists separately from the language of imported statements and drafts. [Design details](DESIGN.md) include the 30px Union Jack and custom azure Russian tricolor.

Passed 16 Vitest tests, ESLint, Prettier, TypeScript, Vite and the standalone Tauri release build. Checked WebKitGTK on Arch using a private Xvfb display and isolated guest storage. Verified both arrow-key directions, Tab exit, Shift+Tab focus, dark and light appearance, exact tricolor pixels and Russian selection after restart. An older settings fixture opened in English and retained its Kotlin preference. A synthetic English statement and Kotlin draft remained readable and their stored records matched after both switches. Ubuntu rendering and screen-reader output remain unverified.

## Phase 5 · Linux desktop integration

**Dock icon follow-up.** The user reported a letter F in the dock. The user-local launcher now references the installed 512px terminal PNG directly. Native packages retain theme lookup. The existing Serpantinum pin was updated locally. The installer leaves shell settings alone. Visual confirmation is reserved for the user.

Added [user-local installation and packaging](docs/LINUX_DESKTOP.md), seven transparent terminal PNGs, a shared desktop entry and GTK window icons. Preserved the Tauri storage identifier. Installed the release for this user with the private Arch WebKitGTK option. No system package changes, publication or push.

**Arch x86_64 checks.** Built optimized Tauri standalone and Debian outputs. Built the local Arch package with makepkg --nodeps because WebKitGTK was extracted privately. Unpacked both archives and verified executable, matching launcher and seven matching PNGs. desktop-file-validate passed with the two-main-category hint. Tested install, reinstall, custom XDG paths with spaces, SVG comparison and uninstall preserving a data fixture. Passed TypeScript, Vite, ESLint, 13 Vitest tests, rustfmt, Clippy, 20 Rust and four Python helper tests. Skipped the opt-in public network test and four host helper tests.

**Graphical checks.** Fuzzel auto-selected Forces from the application menu on niri/Wayland with isolated guest data. Confirmed the installed executable under ~/.local/lib/forces running from /tmp, title Forces and app_id forces. Left the pre-existing user window alone. On X11 with private Xvfb, gtk-launch opened the entry, GTK resolved each exact icon size with transparent corners and xprop reported WM_CLASS forces/Forces. After adding the GTK icon list, _NET_WM_ICON exposed 16, 32, 48, 64 and 128px images.

**Limits.** No Ubuntu, GNOME, KDE, physical X11 desktop, dock, switcher or decoration appearance check. No system package installation or clean-machine test. The Debian artifact built on Arch only verifies layout. Stopped the optional AppImage attempt while Tauri was waiting for AppRun. Private runtime libraries require manual updates.

## Phase 5 · Native local reader and Companion import

**User-authorized fallback.** [Decision record](docs/research/PROBLEM_RETRIEVAL.md) and [usage](README.md). Local HTML import, one-shot Competitive Companion reception and JSON files now support offline reading or samples in Workspace. The first eligible sample is available in Local test without modifying personal cases. No automatic website retrieval, official statement cache, direct embedded navigation or change to the API scheduler. Crawler restrictions on research agents do not determine ordinary browser navigation. Embedding permission and isolation remain unresolved.

**Checks on Arch.** Passed 20 Rust tests including loopback and synthetic import checks, 13 Vitest tests, 3 Python reader and 4 helper tests. Skipped the public profile smoke test and 4 host helper tests. Passed rustfmt, Clippy, Prettier, ESLint, TypeScript, Vite and Tauri release --no-bundle. Inspected WebKitGTK on private Xvfb with temporary runtime libraries, isolated data, refused HTTPS proxy and startup cooldown. Used synthetic content keyed 2304A throughout. A local Companion-format POST returned 200. Confirmed preview, copy feedback and first sample execution. Imported synthetic HTML with a formula, table, note and two examples, reopened offline and ran sample two. Both Python runs showed exit 0 and Local match. Also checked both exact outputs directly via runner.py. Verified another language version with an inline project PNG and HTTP 400 for a mismatched index, retaining the current copy.

**Limitations.** The desktop file portal did not respond on private Xvfb. Used the normal GTK file chooser with GTK_USE_PORTAL=0 for the test process only. An isolated D-Bus session could not start the systemd user unit. Repeated on the normal session bus with sandbox protections intact. No live extension, actual Codeforces statement or real 2304A sample was obtained. No official website network failure, challenge handling or real page fidelity test. No website automation, external inquiry, solution submission or push.

## Phase 5 · Statement availability and Notes

**Automatic retrieval remains blocked.** [Current review and sources](docs/research/PROBLEM_RETRIEVAL.md). No documented API body or confirmed website extraction, embedding and retention permissions. The old manual field was intentional. Added a local Rust availability check, a read-only panel with a copyable public link, and per-journal migration into Notes on load. The next journal write persists the migration. No change to network access, CSP, runner or submission.

**Verified.** Passed 13 Vitest tests, 15 offline Rust tests, 3 synthetic Python reader tests, ESLint, Prettier, rustfmt, Clippy, TypeScript, Vite and optimized Tauri --no-bundle. Inspected WebKitGTK on private Xvfb with temporary Arch dependencies, isolated storage, a refused HTTPS proxy and startup sync held by the scheduler cooldown. Opened a synthetic catalog problem, checked the copy confirmation for a synthetic record keyed 2304A and confirmed old text including literal markup appeared after existing Notes.

**Unverified.** No real problem page request for 2304A or other tasks, no live sample extraction, execution of imported cases, language or offline statement cache, or statement transport failure test. The offline XML tests cover synthetic math, table, image references, multiple samples and hostile input only. Skipped the opt-in profile network test. No external inquiry or push.

## Phase 5 · Redesigned release on the desktop

Closed the previous window normally and launched the optimized redesign on Niri/Wayland with the existing desktop data and preferences. Verified the running executable matched the rebuilt binary and held the normal SQLite cache open. Inspected Home at 1912×1154 with the tracked profile, cached history, heatmap, recent submissions and practice picks visible. Left Forces open for review. No manual refresh, profile switch or preference edits.

## Phase 5 · Soft minimalist desktop refresh

Applied the [updated visual system](DESIGN.md) across the existing desktop screens. Shared an original terminal SVG across onboarding, the rail and About, and rendered its PNG for the Linux window icon. Removed sidebar credits and retained About and README attribution. Added a guest welcome, personalized Home, rounded editor and table surfaces, themed switches, motion preferences and a native HTML catalog confirmation with Cancel focused. Kept bundled CodeMirror, manual statement entry and manual submission. No changes to data sources, IPC, sync, runner permissions or Phase 3 gates.

**Checks on Arch Linux.** Passed 12 Vitest and 13 offline Rust tests, ESLint, Prettier, TypeScript, Vite and optimized Tauri `--no-bundle`. Inspected the standalone WebKitGTK release with the existing temporary libraries on private Xvfb at 1366×768 and 1920×1080. Used isolated guest storage and a synthetic SQLite cache with a forced scheduler cooldown. Reviewed all seven destinations and guest onboarding at both sizes. Fixed clipped rating digits and native select fills. Also checked all Settings categories, light theme, catalog keyboard navigation, palette, confirmation cancellation, Focus Mode, split dragging, save and draft persistence after restart. A sandboxed Python draft printed 42 with exit 0.

**Limits.** Only the written redesign brief was attached, so direct reference-image comparison was unavailable. No native Wayland, installed launcher, assistive technology or reduced-motion runtime check. No live sync, network test, Kotlin execution, WakaTime account operation or submission. System-rendered menus and tooltips may vary by desktop.

## Phase 5 · Incremental startup sync

Implemented [cache-first startup](docs/ARCHITECTURE.md) for the active public handle. Enabled by default with a General preference. The shared scheduler checks recent submissions in pages of 20. Manual account refresh still scans all pages for older rejudges and previously hidden submissions. No polling, account login or solution submission.

**Native verification.** Restarted the optimized release on Niri/Wayland with existing preferences and storage. Without manual refresh, Settings reported 20 checked and zero new. Inspected both Submissions pages. Only the newest 20 observation times changed. The other 49, the full scan time and 39 distinct solves remained unchanged. No new public submission was available during this check. Synthetic tests covered new IDs across several pages, verdict changes, duplicates, guest startup, cooldown and per-profile isolation. Passed 13 offline Rust and 12 Vitest tests, Clippy, rustfmt, ESLint, Prettier, TypeScript, Vite and Tauri --no-bundle. Used the live app instead of the separate opt-in public Rust test.

Rechecked the [introduction](https://codeforces.com/apiHelp), [methods](https://codeforces.com/apiHelp/methods), [objects](https://codeforces.com/apiHelp/objects), [crawler rules](https://codeforces.com/robots.txt) and [terms](https://codeforces.com/terms) on 2026-12-30. The [general](https://codeforces.com/blog/entry/4088) and [AI](https://codeforces.com/blog/entry/133941) round pages remained inaccessible. No round targeted.

## Phase 5 · Full public submission history

Replaced the 50-row API and snapshot limits with [checked pagination and transactional history sync](docs/ARCHITECTURE.md). Added SQLite v2 coverage tracking, full-history statistics, a coverage line and navigation through all cached submissions. Rechecked the [API introduction](https://codeforces.com/apiHelp), [methods](https://codeforces.com/apiHelp/methods), [objects](https://codeforces.com/apiHelp/objects), [crawler rules](https://codeforces.com/robots.txt) and [terms](https://codeforces.com/terms) on 2026-12-30. [General](https://codeforces.com/blog/entry/4088) and [AI](https://codeforces.com/blog/entry/133941) round pages remained inaccessible. Public reads only.

**Verification.** The native Niri/Wayland release migrated the existing partial cache. Two manual refreshes returned Sync OK with identical counts. Checked Analytics, the second Submissions page and the oldest submission. A separate public user.status read with a different count confirmed the total, unique IDs, oldest ID, accepted attempts and distinct solves. The active profile fit one API page. Synthetic tests exercised multiple pages, exact boundaries, interrupted reads, moving history, migration, deduplication and older solves. Passed 11 offline Rust and 11 Vitest tests, rustfmt, Clippy, ESLint, Prettier, TypeScript, Vite and the optimized Tauri --no-bundle build. The separate opt-in Rust network test was skipped in favor of desktop verification.

**Limits.** Only public observations are available. Each manual refresh scans the full history and can take longer on large profiles. Missing observations are retained. The API offers no atomic snapshot. A detected shift requires a fresh manual scan. Existing rolling chart windows remain unchanged.

## Phase 5 · Public sync reliability

[Investigation and limits](docs/CONNECTIVITY.md). The old 8 s connect deadline was shorter than an observed 16.1 s TLS setup interval on the desktop history path. A controlled 10 s resolver delay also reproduced Offline. The prior error mapping discarded the exact cause of the original incident. Public reads now share a native client, allow 20 s to connect and 60 s per request, and retry selected transient failures once through the existing scheduler. Added Sync all, a last-operation indicator, dismissible cache-aware errors and sanitized diagnostics under Settings → Integrations. No change to public access scope or TLS verification.

**Arch checks.** Real curl profile request returned HTTP 200. Native sync with connection reuse loaded the requested profile, 50 recent submissions and 11,652 problems in 5.48 s. Tested release onboarding and Sync all with temporary WebKitGTK dependencies, private Xvfb and isolated storage. Reopened the populated cache with a refused loopback HTTPS proxy. Settings showed the affected method, proxy failure and one attempt. Verified unchanged profile, history and catalog timestamps and counts. No user database edits or system network changes.

Optimized Tauri --no-bundle build, TypeScript, Vite, ESLint, Prettier, rustfmt, Clippy, 10 Vitest, 8 offline Rust, one opt-in Rust network check and 4 Python tests passed. Four host Python checks skipped. No signed reads, website sessions or submission actions. No distribution or push.

**Native desktop verification · 2026-12-30.** Restarted the rebuilt release on Niri/Wayland with the existing desktop data directory and preferences. Used Track handle in Home with the requested public handle. Home displayed the profile and 50 recent observations. Settings showed 11,652 cached problems and confirmed the profile, history and problemset update at 20:42 local time. The footer showed Sync OK. Returned to Home and left Forces running. No sign-in or settings changes.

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

The [prior experiments](docs/research/POC_RESULTS.md) used synthetic statements, a local Chromium session and a simulated handoff. They left production runner isolation partially verified. Under the requested stop condition, no application changes were made, including independent filter, history or editor work. No website fallback, login, real submission or external inquiry. See [requirements to resume](docs/ROADMAP.md). The requested DESIGN.md was absent from the checkout and available Git history.

**Baseline verification.** ESLint, rustfmt, 2 Vitest tests, 5 Rust tests and 11 Python tests passed. Skipped the opt-in network test and four host runner tests. The production Tauri build with `--no-bundle` passed using the local Arch libraries described below, including TypeScript and Vite checks. The blocked workflow could not be tested end to end or manually.

## Phase 2 · Desktop foundation

**Phase 2 desktop foundation implemented.** The authorized scope covers public reads and local caching. The [Phase 1 results](docs/research/POC_RESULTS.md) and [Phase 0 feasibility decision](docs/research/FEASIBILITY.md) still apply to the broader workflow. See [build instructions](README.md), [architecture](docs/ARCHITECTURE.md) and [roadmap](docs/ROADMAP.md).

## Evidence

- Rechecked the [API introduction](https://codeforces.com/apiHelp), [methods](https://codeforces.com/apiHelp/methods), [objects](https://codeforces.com/apiHelp/objects), [terms](https://codeforces.com/terms) and [crawler directives](https://codeforces.com/robots.txt). The reader could not access the [general round rules](https://codeforces.com/blog/entry/4088) or [AI rules](https://codeforces.com/blog/entry/133941). No round participation, website automation, login, solution submission or inquiry.
- Anonymous Rust smoke test and release onboarding both retrieved a real public profile, 11,652 problems and 50 visible submissions. Intermittent transport timeouts occurred. The app displayed a connection error and manual retry succeeded. No development handle is configured in the project.
- Arch x86_64 release opened without a server on XWayland. Checked onboarding, navigation and persisted profile, catalog and history on a private Xvfb display. The first forced X window destruction produced a GDK error. Reopening recovered the data, and a standard WM_DELETE_WINDOW close exited cleanly.
- This host lacked system WebKitGTK and sudo required a password. Used locally extracted Arch dependencies including WebKitGTK 2.54.4 verified against pacman SHA-256 values, with a temporary read-only /usr overlay for helper discovery. A first namespace lacked device nodes and JavaScriptCore crashed. Restoring normal device nodes fixed startup. No system packages changed. These local test files are excluded from Git. The normal executable requires distro runtime libraries.
- Verified offline npm ci from the lockfile, optimized Tauri build, TypeScript build, ESLint, Prettier, two Vitest tests, rustfmt, Clippy, five offline Rust tests and one separate opt-in public smoke test. Phase 1 offline suite passed 11 tests with four host-only checks skipped.

## Limits

Ubuntu and native Wayland remain unverified. No distribution or clean-machine install tested. This version tracks current handles only and checks the latest 50 public submissions per refresh. Full backfill, automated freshness checks, profile deletion controls and richer recovery remain deferred. No signed reads, web sessions, statements, editor or runner. No packages published.
