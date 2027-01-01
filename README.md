<div align="center">

<img src="src-tauri/icons/forces.svg" alt="Forces logo" width="88" height="88" />

# Forces

**A pleasant, Rosé Pine–inspired desktop companion for Codeforces practice.**

<sub><b>English</b> · <a href="README.ru.md">Русский</a></sub>

<p>
  <a href="https://github.com/Yue3448/Forces/releases/tag/v0.3.0"><img alt="Release v0.3.0" src="https://img.shields.io/badge/release-v0.3.0-c4a7e7?style=for-the-badge&labelColor=1e1c24" /></a>
  <a href="#arch-linux"><img alt="Arch Linux" src="https://img.shields.io/badge/Arch_Linux-x86__64-1793d1?style=for-the-badge&logo=archlinux&logoColor=e0def4&labelColor=1e1c24" /></a>
  <a href="#debian--ubuntu"><img alt="Debian" src="https://img.shields.io/badge/Debian-amd64-a81d33?style=for-the-badge&logo=debian&logoColor=e0def4&labelColor=1e1c24" /></a>
  <a href="#windows"><img alt="Windows" src="https://img.shields.io/badge/Windows-x86__64-0078d4?style=for-the-badge&logo=windows&logoColor=e0def4&labelColor=1e1c24" /></a>
</p>

<p>
  <img alt="Tauri 2" src="https://img.shields.io/badge/Tauri-2-24c8db?style=flat-square&logo=tauri&logoColor=e0def4&labelColor=1e1c24" />
  <img alt="React 19" src="https://img.shields.io/badge/React-19-61dafb?style=flat-square&logo=react&logoColor=e0def4&labelColor=1e1c24" />
  <img alt="Rust 2024" src="https://img.shields.io/badge/Rust-2024-dea584?style=flat-square&logo=rust&logoColor=e0def4&labelColor=1e1c24" />
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-9ccfd8?style=flat-square&labelColor=1e1c24" /></a>
</p>

<p>
  <a href="#features">Features</a> ·
  <a href="#installation">Installation</a> ·
  <a href="#keyboard-shortcuts">Shortcuts</a> ·
  <a href="#development--build-from-source">Development</a> ·
  <a href="#repository-structure">Structure</a> ·
  <a href="#contributing">Contributing</a> ·
  <a href="#license">License</a>
</p>

</div>

---

> **Disclaimer.** Forces is an unofficial, personal, non-commercial desktop client for Linux and Windows for **public** Codeforces profiles, problem metadata, and submission history. **Codeforces is the sole official judge.** Forces collects no passwords, creates no website session, and submits no solutions. Developed entirely with **AI agents** under human direction (**Yue3448** — concept; **AI agents** — implementation). Neither Codeforces, OpenAI, nor Google endorses or is affiliated with Forces.

---

## Introduction

I recently got into solving problems on Codeforces, and at one point I wondered: what if you could solve problems in a place where you can comfortably work with both the problem statement and your solution code at the same time, without switching back and forth between an IDE and a browser tab? That's how I came up with the idea for this project. This project is neither educational nor commercial. I'm using AI to build a tool where you can learn to program without the help of AI.

---

## Features

- **Dark & Light themes with Iris / Ocean / Mint accents** — A Rosé Pine–inspired visual system across the collapsible sidebar, Home dashboard, Analytics charts, Problemset catalog, Settings, and dialogs, with independent interface, statement, and editor scaling plus reduced-motion support.
- **Upgraded Problemset & Notebook catalog** — Fast local browsing with multi-token search (problem ID, title, and tags), an **AND / OR tag picker with live counts** and expandable row tags, **rating range filtering with presets** (`≤1200`, `1200–1600`, `1600–2000`, `2000+`, `Unrated`), **extended status filters** (`Solved`, `Attempted`, `No observed solve`, `Has draft`, `Bookmarked`, `Revision`, `Independent`, `Assisted`), column **sorting** (`rating`, `id`, `title`, `status`, `tags`), and configurable pagination (`25 / 50 / 100`).
- **CodeMirror 6 editor with 17-language picker & SVG icons** — Bundled syntax highlighting, rainbow brackets, bracket matching, indentation guides, code folding, Find & Replace (`Ctrl+F` / `Ctrl+H`), Go to line (`Ctrl+G`), match highlighting, manual Python/Kotlin snippets, non-intrusive identifier-only completion, layout-safe `Ctrl+Z` / `Ctrl+Shift+Z` / `Ctrl+Y`, and a scrollable picker featuring bundled SVG icons for 17 Codeforces languages (Python, C++, C, Kotlin, Java, C#, Rust, Go, JavaScript, Ruby, PHP, Haskell, OCaml, Pascal, Scala, D, Perl) paired with a Codeforces-style compiler/interpreter selector.
- **Local test suite runner & traceback view** — Optional bounded execution for Python 3, PyPy 3, and Kotlin via systemd user services, cgroup v2, and bubblewrap. Run individual cases or suites (up to 20 cases) with cancellation, retry failed, **Exact / Lines / Tokens** comparison modes, first-difference highlighting, syntax hints, and clickable `main.py` **traceback links** that jump straight to the offending line in an unchanged draft. Local checks never replace official Codeforces verdicts.
- **KaTeX statement reader & clipboard import** — Paste statements from your clipboard (`Ctrl+Shift+V`, HTML preferred or plain text, up to 1 MiB) into editable offline Markdown rendered with local [KaTeX](https://katex.org/) math, contextual math formatting review, clipboard diagnostics, UTF-8 HTML/JSON file import, and 60-second [Competitive Companion](https://github.com/jmerle/competitive-companion) reception on port `27127`.
- **English & Russian interface** — Instant UI localization between **English** and **Русский** (kept separate from draft and statement languages) with Latin and Cyrillic keyboard shortcut fallback (`event.code`).
- **Public tracking, analytics & Notebook** — Track any public Codeforces handle with cache-first startup sync, full-history manual refresh, activity heatmap, rolling solves, verdict and difficulty breakdowns, bookmarks, revision marks, personal notes, and opt-in WakaTime activity tracking.

---

## Installation

Download packages from [GitHub Releases](https://github.com/Yue3448/Forces/releases/latest). Packaged builds are standalone and do not require Node.js or a development server. Close Forces before upgrading.

### Arch Linux

Download `forces-x86_64.pkg.tar.zst` from the latest release and install it with `pacman`:

```sh
sudo pacman -U ./forces-x86_64.pkg.tar.zst
```

Alternatively, build the package locally from [`packaging/linux/PKGBUILD`](packaging/linux/PKGBUILD) after compiling the release binary:

```sh
npm ci
npm run tauri -- build --no-bundle
cd packaging/linux
makepkg -si
```

### Debian / Ubuntu

Download `forces-amd64.deb` from the latest release and install it with `apt`:

```sh
sudo apt install ./forces-amd64.deb
```

> **Note:** Linux release packages are built against Debian 13 (`libssl3t64`) and Arch Linux (`openssl>=4`). Ubuntu runtime testing is still pending. See [docs/LINUX_DESKTOP.md](docs/LINUX_DESKTOP.md) for details and the user-local [`packaging/linux/install.py`](packaging/linux/install.py) launcher option.

### Windows

Download either installer from the latest release:

- **NSIS installer:** `forces-x86_64-setup.exe`
- **MSI installer:** `forces-x86_64.msi`

Windows installers are produced via the GitHub Actions workflow `windows-packages.yml` (Tauri 2 bundle targeting x86_64 Windows).

### Verify Checksums (SHA-256)

Place the corresponding checksum file beside your downloaded package and verify it before installing.

**Linux:**

```sh
sha256sum --ignore-missing -c SHA256SUMS-linux
```

**Windows (PowerShell):**

```powershell
Get-Content SHA256SUMS-windows | ForEach-Object {
  $expected, $file = $_ -split '\s+', 2
  $file = $file.TrimStart('*')
  if (Test-Path $file) {
    $actual = (Get-FileHash -Algorithm SHA256 $file).Hash.ToLower()
    "{0}: {1}" -f $file, $(if ($actual -eq $expected.ToLower()) { "OK" } else { "FAILED" })
  }
}
```

Confirm `OK` appears next to the downloaded filename.

---

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl+K` | Open command palette |
| `Ctrl+B` | Collapse / expand left navigation sidebar |
| `Alt+1` – `Alt+7` | Switch destination (Home, Problemset, Workspace, Submissions, Analytics, Notebook, Settings) |
| `Ctrl+Shift+F` | Toggle Focus Mode in Workspace |
| `Alt+R` / `Alt+Shift+R` | Run selected local case / all cases in Workspace |
| `Ctrl+G` | Go to a line in the editor |
| `Ctrl+S` | Explicitly save current draft |
| `/` | Focus catalog search (outside text inputs) |
| `Ctrl+F` / `Ctrl+H` | Find / Replace in editor |
| `Ctrl+Space` | Manually open completion popup |
| `Tab` / `Shift+Tab` | Accept active completion or indent / outdent |
| `Escape`, then `Tab` | Leave editor with keyboard focus |
| `Ctrl+Z` / `Ctrl+Shift+Z` / `Ctrl+Y` | Undo / Redo (Latin and Cyrillic layouts) |
| `Ctrl+Shift+V` | Paste statement from clipboard (Workspace → Statement) |
| `Ctrl+Shift+D` · `Ctrl+/` | Duplicate line · Toggle comment |
| `Alt+↑` / `Alt+↓` · `Ctrl+Alt+↑` / `↓` | Move line · Multi-cursor |

Shortcuts support both Latin and Cyrillic layouts (`event.code` fallback) and can be customized under **Settings → Keybindings**.

---

## Development & Build from Source

### Prerequisites

- **Node.js** 22.12+ and **npm**
- **Rust** stable toolchain (with `rustfmt` and `clippy`)
- **Linux system libraries:**
  - *Arch Linux:* `base-devel`, `pkgconf`, `webkit2gtk-4.1`, `gtk3`, `openssl`, `librsvg`, `xdotool`
  - *Debian 13 / Ubuntu 24.04+:* `build-essential`, `pkg-config`, `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, `libssl-dev`, `librsvg2-dev`, `libxdo-dev`
- **Optional local runner helpers (Linux):** `/usr/bin/python3` (3.10+), systemd user services, cgroup v2 (`cpu`, `memory`, `pids`), and `bubblewrap` with user namespaces (plus Kotlin compiler and compatible Java runtime for Kotlin tests).

### Common Commands

```sh
# Install frontend dependencies and fetch locked Rust crates
npm ci
cargo fetch --locked --manifest-path src-tauri/Cargo.toml

# Run the desktop app in development mode
npm run tauri -- dev

# Frontend scripts
npm run dev       # Vite dev server only
npm run build     # TypeScript check (tsc --noEmit) + Vite production build
npm test          # Vitest unit/component test suite
npm run lint      # ESLint across src/
npm run format    # Prettier formatting

# Rust & Python checks
cargo test --locked --manifest-path src-tauri/Cargo.toml
cargo fmt --check --manifest-path src-tauri/Cargo.toml
cargo clippy --locked --all-targets --manifest-path src-tauri/Cargo.toml -- -D warnings
python3 -B -m unittest discover -s src-tauri
```

### Production Tauri Build

Build a standalone optimized binary that embeds the compiled frontend and bundled SQLite without requiring Node.js or Vite at runtime:

```sh
npm run tauri -- build --no-bundle
```

The Linux executable is written to `src-tauri/target/release/forces`. For an opt-in live public Codeforces API smoke test, pass a public handle via `FORCES_TEST_HANDLE` and run `cargo test --locked public_reads -- --ignored --nocapture` inside `src-tauri`.

---

## Local Data

| Data | Location |
| --- | --- |
| Active handle, public observations, sync timing, clipboard statements | `$XDG_DATA_HOME/app.forces.desktop/forces.sqlite3` (Linux default: `~/.local/share`) |
| Drafts, personal notes, local test cases, learning marks, preferences | WebKit / WebView local storage for the app origin *(unencrypted, quota-limited)* |

Keep separate backups of important work and never store passwords or secrets in Forces.

---

## Repository Structure

```text
Forces/
├── src/                  # React 19 + TypeScript UI, catalog, CodeMirror 6 editor, KaTeX reader, i18n
│   ├── assets/languages/ # 17 bundled programming language SVG icons
│   └── components/ui/    # Adapted shadcn/ui primitives (with MIT license notice)
├── src-tauri/            # Tauri 2 Rust backend, SQLite cache, public API client, runner & WakaTime helpers
│   ├── icons/            # App SVG logo and rendered desktop icons
│   ├── migrations/       # SQLite schema migrations
│   └── src/              # Rust modules (API sync, clipboard, statement import, suite runner)
├── packaging/linux/      # Arch PKGBUILD, Debian control file, desktop entry, release & notice scripts
├── docs/                 # Architecture, roadmap, decisions, research notes, and task handoffs
│   ├── research/         # Feasibility, API, retrieval, editor, and security studies
│   └── tasks/            # Shared Codex / Antigravity task records
├── .github/              # Issue/PR templates and CI workflows
├── CHANGELOG.md          # Release history
├── DESIGN.md             # Visual system, scaling, and metric definitions
├── PROGRESS.md           # Chronological verification and milestone log
└── README.ru.md          # Russian documentation
```

---

## Contributing

Contributions, bug reports, and focused pull requests are welcome.

- Report bugs using the [Bug Report template](.github/ISSUE_TEMPLATE/bug_report.yml).
- Suggest improvements using the [Feature Request template](.github/ISSUE_TEMPLATE/feature_request.yml).
- Open pull requests following the [Pull Request template](.github/PULL_REQUEST_TEMPLATE.md).
- Please keep changes scoped, use synthetic fixtures in tests, never commit credentials or private handles, and include the checks you actually ran. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/ROADMAP.md](docs/ROADMAP.md), and [docs/DECISIONS.md](docs/DECISIONS.md) for context.

---

## License

Forces is licensed under the [MIT License](LICENSE) (`Copyright (c) 2026-2027 Yue3448 / Forces contributors`).

- **Concept, product direction, and testing:** Yue3448
- **Implementation:** OpenAI Codex (under human direction)
- **Third-party notices:** Adapted [shadcn/ui button](https://ui.shadcn.com/r/styles/new-york-v4/button.json) carries its [MIT license](src/components/ui/LICENSE.md). Release packages include generated notices for bundled production dependencies via [`packaging/linux/notices.py`](packaging/linux/notices.py).
