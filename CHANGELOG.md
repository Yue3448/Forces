# Changelog

All notable changes to Forces are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.3.0] - 2027-01-02

### Added
- **Upgraded Problemset & Notebook catalog** (`ed48d64`) — Multi-token search across problem ID, title, and tags; searchable AND/OR tag picker with live counts and expandable row tags; rating range inputs with quick presets (`≤1200`, `1200–1600`, `1600–2000`, `2000+`, `Unrated`); extended status filters (`Solved`, `Attempted`, `No observed solve`, `Has draft`, `Bookmarked`, `Revision`, `Independent`, `Assisted`); sortable columns (`rating`, `id`, `title`, `status`, `tags`); and configurable pagination (`25 / 50 / 100`).
- **Russian translations for catalog upgrade** (`5b43894`) — Localized catalog search, tag filters, status options, sorting labels, and pagination controls.
- **Phase 5 editor tools** (`b4f8f04`) — Added `@codemirror/search` and `@codemirror/lint`, Go to line (`Ctrl+G`), selection match highlighting, manual Python and Kotlin snippet insertion bar, Python syntax hints, and bounded Replace all.
- **Bounded local test suites** (`b4f8f04`) — Suite execution with live per-case status updates, cancellation (`Stop`), retry failed, personal test case storage, PyPy 3 runtime discovery, and explicit **Exact / Lines / Tokens** comparison modes with first-difference highlighting.
- **17-language picker with bundled SVG icons** (`b4f8f04`) — Replaced the native Workspace draft language `<select>` with a scrollable picker bundling 17 language SVGs under `src/assets/languages/` and a separate Codeforces-style compiler/interpreter dropdown (icons shown only on programming languages).
- **Clickable Python traceback navigation** (`b4f8f04`, `8cd9a23`) — Recognized `main.py` traceback frames jump directly to the referenced line in an unchanged draft, with highlighted headers, code lines, and exceptions.
- **Windows & Arch Linux packaging and repository polish** — Added root MIT `LICENSE`, `CHANGELOG.md`, GitHub issue/PR templates, redesigned `README.md` with Windows/Linux installation and SHA-256 verification instructions, alongside Arch Linux and Windows packaging work for v0.3.0.
- **Shared agent workflow documentation** (`45d0a58`) — Added `AGENTS.md`, `GEMINI.md`, `docs/DECISIONS.md`, and `docs/tasks/` handoff records; moved `ARCHITECTURE.md` and `ROADMAP.md` under `docs/`.

### Changed
- **UI polish across global shell and screens** (`d7180a1`) — Refined visual design, depth, borders, and spacing across the global shell, Home, Analytics, Settings, and dialogs for Dark & Light themes with Iris, Ocean, and Mint accents.
- **Workspace editor tools, test panel, and traceback polish** (`8cd9a23`) — Improved layout, styling, and usability across the editor toolbar, test suite panel, and traceback display.

## [0.2.2] - 2027-01-01

### Added
- **Enhanced CodeMirror 6 editor** (`dfdb92a`) — Rainbow brackets (syntax-tree-aware with unmatched underlines), bracket matching, indentation guides with active block highlight, code folding, Find & Replace (`Ctrl+F` / `Ctrl+H`), configurable snippets manager, and compartment-based Settings → Editor reconfiguration without losing undo history.
- **Layout-safe undo/redo and collapsible sidebar** (`40d36d5`, `3d4842b`) — Added `event.code` fallback for `Ctrl+Z` / `Ctrl+Shift+Z` / `Ctrl+Y` across Latin and Cyrillic layouts, and a persistent collapsible navigation sidebar (`Ctrl+B`) with a toggle button visible across window widths.
- **Clipboard math recovery & embedded diagnostics** (`9289599`, `a14d8a9`, `a4fe7d5`, `1be6245`) — Improved math script extraction through Markdown conversion with reviewable reprocessing, per-import contextual math review for ambiguous bounds, and a read-only Clipboard diagnostics dialog inside Workspace → Statement (removing the standalone Python inspector script).
- **Russian README & refreshed badges** (`ed9b9dd`) — Added `README.ru.md` and refreshed `README.md` with Rosé Pine–styled badges.

### Changed
- **Non-intrusive, identifier-only autocompletion** (`87f1311`, `3c57175`) — Replaced snippet-heavy default completion with identifier-only keywords, built-ins, and local symbols (2+ chars, 300 ms delay or `Ctrl+Space`), accepted only via `Tab` or click; restricted auto-closing pairs to `()`, `[]`, `{}`, `''`, and `""`; documented `Escape`-then-`Tab` accessibility.
- **Dependencies & release prep** (`d3ccd35`, `bd4f9cc`) — Explicitly declared `@codemirror/autocomplete`, updated `katex` and `lucide-react`, and bumped package versions for Arch Linux and Debian 13.

## [0.2.1] - 2027-01-01

### Added
- **Independent UI scaling and workspace zoom** (`a4fc02a`) — Persistent WebKit page zoom plus independent statement reader and CodeMirror editor font sizing in English and Russian, with keyboard zoom controls and reset.
- **Automated Linux release packaging** (`38ce140`, `78f8f93`) — GitHub Actions workflow (`linux-packages.yml`) building Arch Linux (`forces-x86_64.pkg.tar.zst`) and Debian 13 (`forces-amd64.deb`) release assets with `SHA256SUMS-linux`, prerelease version ordering, and stable download links.

### Changed
- **Release prep** (`9ac839a`) — Bumped version to `0.2.1` across npm, Cargo, PKGBUILD, WakaTime helper, and Linux desktop documentation.

## [0.2.0] - 2027-01-01

### Added
- **Linux release downloads** (`a75fc72`) — Initial GitHub Release packages for Arch Linux (`x86_64`, OpenSSL 4) and Debian 13 (`amd64`, `libssl3t64`) with generated third-party dependency notices and checksums.
- **Clipboard statement import & offline Markdown reader** (`e8de45c`, `9b07365`) — Paste statements from clipboard (`Ctrl+Shift+V`) as editable offline Markdown stored per profile/problem/language in SQLite, with reviewed sample test import into Local test.
- **English & Russian interface selector** (`52e0093`) — Persistent EN/RU UI switching in Settings → General with bundled flag icons.
- **Linux desktop integration** (`e3971f7`, `833714a`) — Desktop launcher entry, user-local installer (`packaging/linux/install.py`), GTK window icons, and seven transparent terminal PNG icon sizes.
- **Local HTML & Competitive Companion import** (`060d74a`) — Authorized local HTML/JSON import and 60-second loopback receiver on port `27127` for Competitive Companion samples.
- **Earlier desktop milestones** (`f489318`–`8cdc77c`) — Phase 0 feasibility study, Phase 1 prototypes, Phase 2 Tauri + SQLite foundation, Phase 4 UI refresh with analytics and Notebook, Phase 5 opt-in WakaTime & sandboxed local execution, full public submission history pagination, incremental startup sync, and sync reliability fixes.
