<div align="center">

<img src="src-tauri/icons/forces.svg" alt="Forces logo" width="84" height="84" />

# Forces

**A calm, Rosé Pine–inspired Linux desktop companion for Codeforces practice.**

<sub><b>English</b> · <a href="README.ru.md">Русский</a></sub>

<p>
  <a href="https://github.com/Yue3448/Forces/releases/latest"><img alt="Latest Release" src="https://img.shields.io/github/v/release/Yue3448/Forces?style=for-the-badge&color=c4a7e7&labelColor=1e1c24" /></a>
  <a href="https://github.com/Yue3448/Forces/actions/workflows/linux-packages.yml"><img alt="Linux Packages CI" src="https://img.shields.io/github/actions/workflow/status/Yue3448/Forces/linux-packages.yml?style=for-the-badge&label=linux%20build&color=9ccfd8&labelColor=1e1c24" /></a>
  <a href="https://github.com/Yue3448/Forces/commits/main"><img alt="Last Commit" src="https://img.shields.io/github/last-commit/Yue3448/Forces?style=for-the-badge&color=f6c177&labelColor=1e1c24" /></a>
  <a href="https://github.com/Yue3448/Forces/stargazers"><img alt="GitHub Stars" src="https://img.shields.io/github/stars/Yue3448/Forces?style=for-the-badge&color=ebbcba&labelColor=1e1c24" /></a>
</p>

<p>
  <img alt="Platform: Linux" src="https://img.shields.io/badge/Platform-Linux-31748f?style=flat-square&logo=linux&logoColor=e0def4&labelColor=1e1c24" />
  <img alt="Arch Linux x86_64" src="https://img.shields.io/badge/Arch_Linux-x86__64-1793d1?style=flat-square&logo=archlinux&logoColor=e0def4&labelColor=1e1c24" />
  <img alt="Debian 13 amd64" src="https://img.shields.io/badge/Debian_13-amd64-a81d33?style=flat-square&logo=debian&logoColor=e0def4&labelColor=1e1c24" />
  <img alt="Tauri 2" src="https://img.shields.io/badge/Tauri-2.x-24c8db?style=flat-square&logo=tauri&logoColor=e0def4&labelColor=1e1c24" />
  <img alt="Rust Edition 2024" src="https://img.shields.io/badge/Rust-2024-dea584?style=flat-square&logo=rust&logoColor=e0def4&labelColor=1e1c24" />
  <img alt="React 19" src="https://img.shields.io/badge/React-19-61dafb?style=flat-square&logo=react&logoColor=e0def4&labelColor=1e1c24" />
  <img alt="TypeScript 5.9" src="https://img.shields.io/badge/TypeScript-5.9-3178c6?style=flat-square&logo=typescript&logoColor=e0def4&labelColor=1e1c24" />
  <img alt="Vite 7" src="https://img.shields.io/badge/Vite-7-c4a7e7?style=flat-square&logo=vite&logoColor=e0def4&labelColor=1e1c24" />
  <img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind_CSS-4-38bdf8?style=flat-square&logo=tailwindcss&logoColor=e0def4&labelColor=1e1c24" />
</p>

<p>
  <img alt="CodeMirror 6" src="https://img.shields.io/badge/CodeMirror-6-d30707?style=flat-square&logo=codemirror&logoColor=e0def4&labelColor=1e1c24" />
  <img alt="SQLite Bundled" src="https://img.shields.io/badge/SQLite-bundled-9ccfe4?style=flat-square&logo=sqlite&logoColor=e0def4&labelColor=1e1c24" />
  <img alt="KaTeX Math" src="https://img.shields.io/badge/Math-KaTeX-9ccfd8?style=flat-square&logo=latex&logoColor=e0def4&labelColor=1e1c24" />
  <img alt="Vitest 4" src="https://img.shields.io/badge/Tests-Vitest_4-f6c177?style=flat-square&logo=vitest&logoColor=e0def4&labelColor=1e1c24" />
  <img alt="i18n: EN / RU" src="https://img.shields.io/badge/i18n-EN_%7C_RU-c4a7e7?style=flat-square&labelColor=1e1c24" />
  <img alt="Unofficial Client" src="https://img.shields.io/badge/Status-Unofficial_%C2%B7_Non--commercial-ebbcba?style=flat-square&labelColor=1e1c24" />
  <img alt="Developed with OpenAI Codex" src="https://img.shields.io/badge/Built_with-OpenAI_Codex-31748f?style=flat-square&labelColor=1e1c24" />
  <img alt="Official Judge: Codeforces" src="https://img.shields.io/badge/Judge-Codeforces-f6c177?style=flat-square&labelColor=1e1c24" />
  <img alt="No Account Required" src="https://img.shields.io/badge/Auth-No_Sign--in_Required-9ccfd8?style=flat-square&labelColor=1e1c24" />
</p>

<p>
  <a href="#download-forces">Download</a> ·
  <a href="#features">Features</a> ·
  <a href="#keyboard-shortcuts">Shortcuts</a> ·
  <a href="#using-forces">Usage</a> ·
  <a href="#build-locally">Build</a> ·
  <a href="#documentation">Docs</a>
</p>

</div>

---

> **Disclaimer.** Forces is an unofficial, personal, non-commercial Linux desktop client for **public** Codeforces profiles, problem metadata and submission history. **Codeforces is the sole official judge.** Forces collects no passwords, creates no website session and submits no solutions. Developed entirely with **OpenAI Codex** under human direction (**Yue3448** — concept, product direction and testing; **OpenAI Codex** — implementation). Neither Codeforces nor OpenAI endorses or is affiliated with Forces.

---

## Features

| Area | What Forces includes |
| --- | --- |
| **Public tracking** | Track any current Codeforces handle without login. Cache-first startup checks the latest 20 public submissions; manual refresh scans the full history for verdict changes and rejudges. |
| **Catalog & analytics** | Cached problemset with search, rating/tag filters, keyboard navigation, activity heatmap, rolling solves, verdict breakdown and difficulty charts. |
| **CodeMirror 6 editor** | Rosé Pine syntax & rainbow brackets, bracket matching, indentation guides, code folding, Find & Replace (`Ctrl+F` / `Ctrl+H`), layout-safe `Ctrl+Z` / `Ctrl+Shift+Z` / `Ctrl+Y` (EN & RU), and `Tab` / `Shift+Tab` indentation with `Escape`-then-`Tab` accessibility. |
| **Editor tools** | Select a word to highlight matches. Use the bar below the draft for line navigation, manual Python and Kotlin snippets and Python syntax hints. Click a recognized `main.py` traceback frame to jump to the line in an unchanged draft. |
| **Non-intrusive completion** | Lightweight identifier-only suggestions for keywords, built-ins and local symbols after 2+ characters (300 ms delay) or `Ctrl+Space`. Accept with `Tab` or click only — `Enter`, `Space` and punctuation never accept completions. No automatic snippet expansion, no ghost text, no AI completion. Pair completion exclusively for `()`, `[]`, `{}`, `''`, `""`. |
| **Collapsible sidebar** | Smooth 180 ms toggle between expanded (212 px, icons + labels) and collapsed (56 px, centered icons + tooltips) via the sidebar button or `Ctrl+B`. State persists across restarts without losing editor contents, cursor or undo history. |
| **Local statements** | Paste from clipboard (HTML preferred, plain text supported) with editable Markdown, local [KaTeX](https://katex.org/) math rendering, contextual math review, clipboard diagnostics, UTF-8 HTML file import, and 60-second [Competitive Companion](https://github.com/jmerle/competitive-companion) reception on port `27127`. |
| **Sandboxed local tests** | Optional bounded Python 3 and Kotlin execution via systemd user services, cgroup v2 and bubblewrap. Run one case or a suite, inspect differences and retry failed cases. Local results are independent of official Codeforces verdicts. |
| **Personalization** | Dark/light themes, Iris/Ocean/Mint accents, English & Russian interface, independent UI/statement/editor scaling, Notebook (bookmarks, revision marks, notes) and opt-in WakaTime activity tracking. |

---

## Download Forces

For the [latest stable release](https://github.com/Yue3448/Forces/releases/latest), pick your distribution and run the command in the download directory. Both packages include the desktop launcher and run standalone without Node or a development server.

| System | Download | Install |
| --- | --- | --- |
| **Arch Linux x86_64** (OpenSSL 4) | [forces-x86_64.pkg.tar.zst](https://github.com/Yue3448/Forces/releases/latest/download/forces-x86_64.pkg.tar.zst) | `sudo pacman -U ./forces-x86_64.pkg.tar.zst` |
| **Debian 13 amd64** | [forces-amd64.deb](https://github.com/Yue3448/Forces/releases/latest/download/forces-amd64.deb) | `sudo apt install ./forces-amd64.deb` |

To verify your download, save [SHA256SUMS-linux](https://github.com/Yue3448/Forces/releases/latest/download/SHA256SUMS-linux) beside the package and run:

```sh
sha256sum --ignore-missing -c SHA256SUMS-linux
```

Look for `OK` next to the downloaded file. Close Forces before upgrading. If you previously used the [user-local installer](#install-in-the-linux-application-menu), uninstall that copy first to avoid launching the older version. See [release notes](https://github.com/Yue3448/Forces/releases/latest) for test coverage.

---

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl+K` | Open command palette |
| `Ctrl+B` | Collapse / expand left navigation sidebar |
| `Alt+1` – `Alt+7` | Switch destination (Home, Problemset, Workspace, Submissions, Analytics, Notebook, Settings) |
| `Ctrl+Shift+F` | Toggle Focus Mode in Workspace |
| `Alt+R` / `Alt+Shift+R` | Run the selected local case / all cases in Workspace |
| `Ctrl+G` | Go to a line in the editor |
| `Ctrl+S` | Explicitly save current draft |
| `/` | Focus catalog search (outside text inputs) |
| `Tab` / `Shift+Tab` | Accept active completion or indent / outdent (in editor) |
| `Escape`, then `Tab` | Leave editor with keyboard focus (standard CodeMirror accessibility) |
| `Ctrl+Space` | Manually open completion popup |
| `Ctrl+Z` / `Ctrl+Shift+Z` / `Ctrl+Y` | Undo / Redo (Latin and Cyrillic layouts) |
| `Ctrl+F` / `Ctrl+H` | Find / Replace in editor |
| `Ctrl+Shift+V` | Paste statement from clipboard (Workspace → Statement, outside text fields) |
| `Ctrl+Shift+D` | Duplicate line in editor |
| `Ctrl+/` · `Ctrl+]` / `Ctrl+[` | Toggle comment · Indent / outdent line |
| `Alt+↑` / `Alt+↓` · `Ctrl+Alt+↑` / `↓` | Move line · Multi-cursor |

All app-level shortcuts support both Latin and Cyrillic keyboard layouts (`event.code` fallback) and can be customized in **Settings → Keybindings**.

---

## Using Forces

Enter a current Codeforces handle on **Home**. The app retrieves public profile data and all publicly visible submissions, then downloads the problemset if absent. **Change handle** switches the active profile after validation. **Refresh account** and **Refresh catalog** are independent. There is no password, sign-in or ownership verification.

Click the sync status in the footer to open **Settings → Integrations**. **Sync all** explicitly refreshes the active profile, full public history and catalog. The status reports the last operation this session. A successful account refresh can leave an older catalog in place. Failure details identify the affected request and whether cached data is available. See [connectivity checks and limitations](docs/CONNECTIVITY.md).

Forces displays the local cache first. On launch it checks the active handle's latest 20 public submissions and continues only while it needs older pages to catch up. The footer opens diagnostics with the number checked and added. Guests stay offline. Disable **Settings → General → Sync submissions on startup** to start from cache only (takes effect on the next launch).

Startup leaves profile details, the problemset and the last full scan time unchanged when history is already cached. Check the displayed timestamps before relying on a result. Refresh the catalog and account once after upgrading to populate tags. After upgrading from a partial cache, use **Refresh account** to fetch every page. **Home** and **Analytics** use the entire cached history. **Submissions** displays 50 rows per page. See [Design and metric definitions](DESIGN.md).

In **Workspace**, the **Statement** tab opens the public problem link in your default browser and accepts a local copy for offline practice. Previous manual statement text appears in **Notes** after any existing notes. Drafts and notes stay local. Drag the divider or use its arrow keys to resize panels. Expand **Local test** to compare outputs exactly. Use **Select draft** and `Ctrl+C` to copy your work. Always use Codeforces for the latest official text and manual submission.

### Read a local statement and run samples

For finished public practice problems only, use material you have permission to import and retain. Forces does not request the website. Check the original page for corrections and missing content.

1. In **Workspace → Statement**, choose **Open in Codeforces**. Select and copy the statement manually in your browser.
2. Return to **Statement** and choose **Paste from clipboard** or press `Ctrl+Shift+V` outside a text field. Forces prefers HTML and accepts plain text. The clipboard payload limit is 1 MiB.
3. Check the preview and statement language. Use **Edit Markdown** to correct text or formulas, then **Save**. **Re-import** previews a replacement. **Cancel** keeps the saved version. Use **Copy Markdown** to export text or **Delete statement** to remove the selected language version after confirmation.
4. For recognized pairs, choose **Review sample tests**, correct either field and choose **Use in local test**. **Personal test** returns to your own inputs.

**Review math formatting** is optional in the preview and saved reader. Compare the original expression with the rendered suggestion, edit the LaTeX if needed, then choose **Accept** or **Reject**. Save to keep accepted changes. **Original import** shows the recovery copy. See [browser checks and limits](docs/research/PROBLEM_RETRIEVAL.md#contextual-clipboard-math--2027-01-01).

To inspect a selection before conversion, open **Workspace → Statement → Clipboard diagnostics**. Choose Firefox or Chromium and click **Read clipboard**. See [supported formats and privacy limits](docs/research/PROBLEM_RETRIEVAL.md#local-clipboard-inspector--2027-01-01).

Clipboard statements are kept in the app's private SQLite file for the selected profile, problem and language and reopen offline. See [format and compatibility notes](docs/research/PROBLEM_RETRIEVAL.md#manual-clipboard-import--2026-12-31).

Other local import options live under **Files and Competitive Companion**:

- **Import HTML or JSON** accepts one UTF-8 saved HTML page with a Codeforces problem statement or a Competitive Companion task file, up to 1 MiB. Use only public, signed-out material.
- **Receive samples** accepts one local POST for 60 seconds on port **27127** from [Competitive Companion](https://github.com/jmerle/competitive-companion). Confirm the preview in Forces. Cancel or leave the tab to stop.
- File and Companion versions reopen offline for the same profile and problem. Clearing the catalog leaves imports intact.
- The [reader](docs/research/PROBLEM_RETRIEVAL.md) supports a subset of HTML, local [KaTeX](https://katex.org/) and embedded PNG images. It does not retrieve external diagrams, load sibling files or execute page scripts.

**Notebook** holds bookmarks, revision items, independent or assisted solve marks and local work. Guests and tracked handles have separate collections.

---

## Settings and Local Tests

Open **Settings** with `Alt+7`. Configure startup destination, catalog sync, theme/accent/scaling, editor preferences, tool paths and shortcuts. Clearing the catalog keeps profiles, history, cooldowns and drafts.

In **Workspace → Local tests**, run your own code with Python 3, PyPy 3 or Kotlin when installed. Other submission targets have no local runner. Changing the language keeps your draft. Select a read-only sample, duplicate it or add a named personal case. Personal cases are stored with the draft. Turn on **Check output** with an empty field to expect empty output. With checking off you can inspect stdout without a match result.

Use **Run selected** (`Alt+R`) or **Run all** (`Alt+Shift+R`, up to 20 cases). **Stop** interrupts the active stage and skips pending cases. **Retry failed** uses the current draft on previously failed cases. Results stay in memory while this workspace is open. Changing the draft or inputs marks old results outdated. After changing only the expectation or comparison mode, use **Compare again** to reuse existing stdout.

**Exact** counts every character. **Lines** treats CRLF as LF and ignores one final newline. **Tokens** compares whitespace-separated strings. The first difference is highlighted in the comparison text. Times include local sandbox overhead. Only Codeforces issues official verdicts.

Optional helpers require `/usr/bin/python3` (3.10+). Execution also requires systemd user services, cgroup v2 with CPU, memory and task controllers, and bubblewrap with user namespaces. Kotlin additionally needs a system Kotlin compiler and compatible Java runtime. Leave paths blank for `/usr/bin` discovery. Unsupported configurations fail closed. See [integration details, sandbox limits and event reference](docs/PHASE5.md).

---

## WakaTime

Tracking starts off. Open **Settings → Integrations** or click the footer indicator. Use an existing official CLI or explicitly install the pinned Linux x86_64 build. Use existing WakaTime configuration or choose **Set private key** with Zenity, `secret-tool` and an unlocked Secret Service provider. Enter the key only in the native prompt. Draft text stays local. Offline heartbeats can sync later. Review [privacy and queue behavior](docs/PHASE5.md) before enabling.

---

## Install in the Linux Application Menu

Close any running copy before opening another against the same profile. Install the [build prerequisites](#build-locally), Python 3, `desktop-file-utils` and the hicolor icon theme. From the project root run as your regular user:

```sh
npm ci
npm run tauri -- build --no-bundle
python3 packaging/linux/install.py
```

Open your application menu and select **Forces**. The launcher runs `~/.local/bin/forces` directly without Node or a development server. The installer writes `applications/forces.desktop` and `icons/hicolor/<size>/apps/forces.png` under `$XDG_DATA_HOME` (default `~/.local/share`).

To upgrade, repeat the build and install. To uninstall, close Forces and run:

```sh
python3 packaging/linux/install.py --uninstall
```

Profiles, drafts and preferences remain. See [Linux packaging, private Arch runtime and verification](docs/LINUX_DESKTOP.md).

---

## Build Locally

Build on the target Linux distribution with current stable Rust (Cargo, rustfmt, Clippy), Node 22.12+ and npm. Development tested with Rust 1.99.1, Node 22.23.3 and npm 12.2.1.

- **Arch Linux:** `base-devel`, `pkgconf`, `webkit2gtk-4.1`, `gtk3`, `openssl`, `librsvg`, `xdotool`
- **Debian 13 / Ubuntu 24.04+ / 26.04:** `build-essential`, `pkg-config`, `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, `libssl-dev`, `librsvg2-dev`, `libxdo-dev` *(Ubuntu validation pending)*

```sh
npm ci
cargo fetch --locked --manifest-path src-tauri/Cargo.toml
npm run tauri -- dev
```

For a standalone optimized release (embeds the compiled frontend, bundles SQLite, runs without Node/Vite):

```sh
npm run tauri -- build --no-bundle
./src-tauri/target/release/forces
```

---

## Checks

```sh
python3 -B -m unittest discover -s src-tauri
# Optional synthetic host sandbox tests
FORCES_TEST_RUNNER=1 python3 -B -m unittest discover -s src-tauri
npm run lint
npm test
npm run build
npx prettier --check src *.ts *.js *.json index.html
cd src-tauri
cargo fmt --check
cargo clippy --locked --all-targets -- -D warnings
cargo test --locked
```

Format with `npm run format` at the root and `cargo fmt` inside `src-tauri`. For a separate opt-in public network check, set `FORCES_TEST_HANDLE` to a public handle and run `cargo test --locked public_reads -- --ignored --nocapture` in `src-tauri`.

---

## Local Data

| Data | Location |
| --- | --- |
| Active handle, public observations, sync timing, clipboard statements | `$XDG_DATA_HOME/app.forces.desktop/forces.sqlite3` (usually `~/.local/share`) |
| Drafts, personal notes, pasted test cases, learning marks, preferences | WebKit local storage for the app origin *(unencrypted, quota-limited)* |

Keep separate copies of important work and never enter secrets. To reset the SQLite cache, close Forces and move the app data directory aside (avoid doing so during a rate-limit cooldown).

---

## Documentation

| Document | Purpose |
| --- | --- |
| [PROGRESS.md](PROGRESS.md) | Verified progress, test results and known limits |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | Provisional system architecture |
| [DESIGN.md](DESIGN.md) | Visual system, scaling and metric definitions |
| [ROADMAP.md](docs/ROADMAP.md) | Roadmap and Phase 1/3 integration gates |
| [DECISIONS.md](docs/DECISIONS.md) | Project decisions and task records |
| [docs/PHASE5.md](docs/PHASE5.md) | Settings, WakaTime, sandbox limits and event reference |
| [docs/LINUX_DESKTOP.md](docs/LINUX_DESKTOP.md) | Linux packaging, release automation and private Arch runtime |
| [docs/CONNECTIVITY.md](docs/CONNECTIVITY.md) | Sync reliability checks and limitations |
| [docs/research/FEASIBILITY.md](docs/research/FEASIBILITY.md) | Phase 0 feasibility decision |
| [docs/research/PROBLEM_RETRIEVAL.md](docs/research/PROBLEM_RETRIEVAL.md) | Statement import, math recovery and clipboard diagnostics |
| [docs/research/POC_RESULTS.md](docs/research/POC_RESULTS.md) | Phase 1 prototype results |

---

## Attribution & License

- **Concept, product direction and testing:** Yue3448
- **Implementation:** OpenAI Codex
- **Project license:** No project license declared
- **Third-party UI notice:** Adapted [shadcn/ui button](https://ui.shadcn.com/r/styles/new-york-v4/button.json) carries its [MIT license](src/components/ui/LICENSE.md).
