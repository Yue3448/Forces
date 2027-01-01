# Forces

A personal, non-commercial Linux desktop client for public Codeforces profiles, problems and submission history. Forces is unofficial and independent of Codeforces. Codeforces is the sole official judge. Developed entirely with OpenAI Codex under human direction.

Yue3448 created the concept, directed the product and tested it. OpenAI Codex implemented it. Neither Codeforces nor OpenAI endorses or is affiliated with Forces.

## Download Forces

For the [latest stable release](https://github.com/Yue3448/Forces/releases/latest), choose your Linux distribution and run the command in the download directory. Both packages include the desktop launcher and work without Node or a development server.

| System | Download | Install |
| --- | --- | --- |
| Arch Linux x86_64 (OpenSSL 4) | [Arch package](https://github.com/Yue3448/Forces/releases/latest/download/forces-x86_64.pkg.tar.zst) | `sudo pacman -U ./forces-x86_64.pkg.tar.zst` |
| Debian 13 amd64 | [Debian package](https://github.com/Yue3448/Forces/releases/latest/download/forces-amd64.deb) | `sudo apt install ./forces-amd64.deb` |

To check your download, save [SHA256SUMS-linux](https://github.com/Yue3448/Forces/releases/latest/download/SHA256SUMS-linux) beside the package and run `sha256sum --ignore-missing -c SHA256SUMS-linux`. Check for `OK` next to the package you downloaded.

Close Forces before upgrading. If you previously used the [user-local installer](#install-in-the-linux-application-menu), uninstall that copy first to avoid launching the older version. See [release notes](https://github.com/Yue3448/Forces/releases/latest) for test coverage.

## Using Forces

Enter a current Codeforces handle on Home. The app retrieves public profile data and all publicly visible submissions, then downloads the problemset if absent. Change handle switches the active profile after validation. Refresh account and Refresh catalog are independent. There is no password, sign-in or ownership verification.

Click the sync status in the footer to open Settings → Integrations. **Sync all** explicitly refreshes the active profile, full public history and catalog. The status reports the last operation this session. A successful account refresh can leave an older catalog in place. Failure details identify the affected request and whether cached data is available. See [connectivity checks and limitations](docs/CONNECTIVITY.md).

Forces displays the local cache first. On launch it checks the active handle’s latest 20 public submissions and continues only while it needs older pages to catch up. The footer opens diagnostics with the number checked and added. Guests stay offline. Disable **Settings → General → Sync submissions on startup** to start from cache only. This setting takes effect on the next launch.

Startup leaves profile details, the problemset and the last full scan time unchanged when history is already cached. Check the displayed timestamps before relying on a result. An older submission may have changed since its last observation. Refresh the catalog and account once after upgrading to populate tags. After upgrading from a partial cache, use **Refresh account** to fetch every page. Home and Analytics use the entire cached history. Submissions displays 50 rows per page. Large profiles take longer because every manual account refresh checks all pages for verdict changes. See [Design and metric definitions](DESIGN.md).

Press Ctrl K for commands or Alt 1–7 for pages. Search the problemset with / and use Down and Enter to open a problem. The Statement tab opens the public problem link in your default browser and accepts a local copy for offline practice. Previous manual statement text appears in Notes after any existing notes. Drafts and notes stay local. Drag the divider or use its arrow keys. Ctrl Shift F toggles Focus Mode. Expand Local test to compare two pasted outputs exactly. Use Select draft and Ctrl+C to copy your work. Use Codeforces for the latest official text and manual submission. Forces has no website session or submission service. History cannot identify a draft.

### Read a local statement and run samples

For finished public practice problems only, use material you have permission to import and retain. Forces does not request the website. Check the original page for corrections and missing content.

1. In **Workspace → Statement**, choose **Open in Codeforces**. Select and copy the statement manually in your browser.
2. Return to Statement and choose **Paste from clipboard** or press **Ctrl+Shift+V** outside a text field. Forces prefers HTML and accepts plain text. The clipboard payload limit is 1 MiB.
3. Check the preview and statement language. Use **Edit Markdown** to correct text or formulas, then **Save**. **Re-import** previews a replacement. **Cancel** keeps the saved version. Use **Copy Markdown** to export text or **Delete statement** to remove the selected language version after confirmation.
4. For recognized pairs, choose **Review sample tests**, correct either field and choose **Use in local test**. The selector opens with the first reviewed pair. These corrections apply to the current workspace session. To keep them with the statement, edit its Markdown. **Personal test** returns to your own inputs.

**Review math formatting** is optional in the preview and saved reader. Compare the original expression with the rendered suggestion, edit the LaTeX if needed, then choose **Accept** or **Reject**. Save to keep accepted changes. For example, plain `109` in a bound remains unchanged unless you confirm a power. **Original import** shows the recovery copy. See [browser checks and limits](docs/research/PROBLEM_RETRIEVAL.md#contextual-clipboard-math--2027-01-01).

To inspect a selection before conversion, open **Workspace → Statement → Clipboard diagnostics**. Choose Firefox or Chromium and click **Read clipboard**. Repeat in the other tab to compare. See [supported formats and privacy limits](docs/research/PROBLEM_RETRIEVAL.md#local-clipboard-inspector--2027-01-01).

Clipboard statements are kept in the app’s private SQLite file for the selected profile, problem and language. Open the same problem to read them offline. The interface language can be switched independently. Missing diagrams, ambiguous labels and formulas that lost their original notation need manual review. See the [format and compatibility notes](docs/research/PROBLEM_RETRIEVAL.md#manual-clipboard-import--2026-12-31).

Other local import options are under **Files and Competitive Companion**.

- **Import HTML or JSON** accepts one UTF-8 saved HTML page with a Codeforces problem statement or a Competitive Companion task file, up to 1 MiB. Verify the title, problem and language before saving. A page without a canonical link needs your identity check. Full pages may include private data, so use only public, signed-out material.
- **Receive samples** accepts one local POST for 60 seconds. Add custom port **27127** in [Competitive Companion](https://github.com/jmerle/competitive-companion), open the same problem in your browser and use its single-problem action. Confirm the preview in Forces. Any local program can send data during this interval. Cancel or leave the tab to stop. Companion supplies limits and examples only. Use JSON import if the extension cannot connect.
- File and Companion versions reopen offline for the same profile and problem. Choose a version, use **Refresh from file** for corrections or **Remove local copy** to discard it. Clearing the catalog leaves imports intact. WebKit storage limits apply. Keep your original files.
- For file and Companion imports, **Local test** selects the first eligible sample automatically. Choose another sample or **Personal test** without overwriting existing inputs. Run only your own code. Exact comparisons can differ from official judging. Interactive and file-based examples may require manual interpretation.
- The [reader](docs/research/PROBLEM_RETRIEVAL.md) supports a subset of HTML, local [KaTeX](https://katex.org/) and embedded PNG images. It does not retrieve external diagrams, load sibling files or execute page scripts.

Notebook holds bookmarks, revision items, independent or assisted solve marks and local work. Guests and tracked handles have separate collections. Tracking a handle does not restrict access to its local collection.

## Settings and local tests

Open Settings with Alt 7. Choose the startup destination, whether account refresh fills an empty catalog, appearance, editor options, tool paths and shortcuts. Clearing the catalog keeps profiles, history, cooldowns and drafts. Changes apply locally. Shortcut conflict detection covers Forces actions and common editing keys. Desktop shortcuts may still take precedence.

Choose Python or Kotlin in Workspace. Changing language keeps the same draft. Ctrl S explicitly saves alongside automatic local writes. Expand Local test, enter standard input and optional expected text, then use Run locally for your own code. Comparison includes trailing newlines. Pasted comparison remains separate. A local match has no official standing.

Optional helpers need /usr/bin/python3 (3.10+). Execution also needs systemd user services, cgroup v2 with CPU, memory and task controllers, and bubblewrap with user namespaces. Kotlin additionally needs a system Kotlin compiler and compatible Java runtime. Leave paths blank for /usr/bin discovery. Unsupported configurations fail closed. See [integration details, sandbox limits and event reference](docs/PHASE5.md).

## WakaTime

Tracking starts off. Open Settings → Integrations or click the footer indicator. Use an existing official CLI or explicitly install the pinned Linux x86_64 build. Use existing WakaTime configuration or choose Set private key with Zenity, secret-tool and an unlocked Secret Service provider. Enter the key only in the native prompt. Set a project fallback and enable tracking. The dashboard opens through xdg-open.

Activity metadata includes a pseudonymous draft filename, language, project and timing. Draft text stays local. Offline heartbeats can sync later. Disable tracking to stop new activity. Review [privacy and queue behavior](docs/PHASE5.md) before enabling.

## Install in the Linux application menu

Close any running copy before opening another against the same profile. Install the [build prerequisites](#build-locally), Python 3, desktop-file-utils and the hicolor icon theme. From the project root run the following as your regular user.

```sh
npm ci
npm run tauri -- build --no-bundle
python3 packaging/linux/install.py
```

Open your application menu and select **Forces**. The launcher runs `~/.local/bin/forces` directly. No terminal, checkout, Node or development server is needed at launch. The installer writes `applications/forces.desktop` and `icons/hicolor/<size>/apps/forces.png` under `$XDG_DATA_HOME` (default `~/.local/share`). Reopen the launcher if it caches its menu.

Repeat the build and install to upgrade. To uninstall, close Forces and run `python3 packaging/linux/install.py --uninstall` with the same XDG settings. Profiles, drafts and preferences remain. Uninstall the user copy before switching to a system package. See [Linux packaging, private Arch runtime and verification](docs/LINUX_DESKTOP.md).

## Build locally

Build on the target Linux distribution. Use current stable Rust with Cargo, rustfmt and Clippy, Node 22.12+ and npm. Development tested with Rust 1.99.1, Node 22.23.3 and npm 12.2.1. Install the system build prerequisites first.

- Arch Linux — base-devel, pkgconf, webkit2gtk-4.1, gtk3, openssl, librsvg and xdotool.
- Debian 13, Ubuntu 24.04 LTS or Ubuntu 26.04 LTS — build-essential, pkg-config, libwebkit2gtk-4.1-dev, libgtk-3-dev, libssl-dev, librsvg2-dev and libxdo-dev. Ubuntu validation is pending.

```sh
npm ci
cargo fetch --locked --manifest-path src-tauri/Cargo.toml
npm run tauri -- dev
```

The development command starts Vite on 127.0.0.1 port 1420 and opens the native window. No API credentials, .env file or configured handle are needed. Close the development app before launching a release against the same database.

```sh
npm run tauri -- build --no-bundle
./src-tauri/target/release/forces
```

The executable embeds the compiled frontend. It requires the Linux desktop runtime including GTK 3, WebKitGTK 4.1 and OpenSSL. It starts without Node, Vite or a local server. SQLite is bundled. Build native packages on their target distribution.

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

Use `npm run format` at the root and `cargo fmt` inside src-tauri to format. For a separate opt-in public network check, close other clients using the API budget, set `FORCES_TEST_HANDLE` to a public handle and run `cargo test --locked public_reads -- --ignored --nocapture` in src-tauri. This uses an in-memory database.

## Local data

The application stores the active handle, public observations and request timing in `$XDG_DATA_HOME/app.forces.desktop/forces.sqlite3` (normally under ~/.local/share). Previous profiles remain cached. Drafts, personal notes, pasted text, learning marks and preferences use WebKit local storage for the app origin, separately from SQLite. This storage is unencrypted, quota-limited and may be cleared with website data. Keep separate copies of important work and never enter secrets. Data is readable by the local user. To reset the SQLite cache, close Forces, then move the app data directory aside. Avoid doing so during a rate-limit cooldown.

See [progress](PROGRESS.md), [architecture](ARCHITECTURE.md), [roadmap](ROADMAP.md), [feasibility](docs/research/FEASIBILITY.md) and [Phase 1 results](docs/research/POC_RESULTS.md). The adapted [shadcn/ui button](https://ui.shadcn.com/r/styles/new-york-v4/button.json) carries its [MIT license](src/components/ui/LICENSE.md).
