# Forces

A personal, non-commercial Linux desktop client for public Codeforces profiles, problems and submission history. Forces is unofficial and independent of Codeforces. Codeforces is the sole official judge. Developed entirely with OpenAI Codex under human direction.

## Using Forces

Enter a current Codeforces handle in Profile. The app retrieves public profile data and the latest 50 visible submissions, then downloads the problemset if absent. Change handle switches the active profile after validation. Refresh account and Refresh catalog are independent. There is no password, sign-in or ownership verification.

Restarting loads the cache without network requests. Check the displayed timestamps before relying on a result. An older submission may have changed since its last observation. The problemset contains metadata only. There is no editor, execution, website session or submission feature.

## Build locally

Build on the target Linux distribution. Use current stable Rust with Cargo, rustfmt and Clippy, Node 22.12+ and npm. Development tested with Rust 1.99.1, Node 22.23.3 and npm 12.2.1. Install the system build prerequisites first.

- Arch Linux — base-devel, pkgconf, webkit2gtk-4.1, gtk3, openssl, librsvg and xdotool.
- Ubuntu 24.04 or 26.04 LTS target — build-essential, pkg-config, libwebkit2gtk-4.1-dev, libgtk-3-dev, libssl-dev, librsvg2-dev and libxdo-dev. Ubuntu validation is pending.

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

The executable embeds the compiled frontend. It requires the Linux desktop runtime including GTK 3, WebKitGTK 4.1 and OpenSSL. It starts without Node, Vite or a local server. SQLite is bundled. Distribution packages are deferred.

## Checks

```sh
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

The application stores the active handle, public observations and request timing in `$XDG_DATA_HOME/app.forces.desktop/forces.sqlite3` (normally under ~/.local/share). Previous profiles remain cached. Data is readable by the local user. To reset, close Forces, then move the app data directory aside. Avoid doing so during a rate-limit cooldown.

See [progress](PROGRESS.md), [architecture](ARCHITECTURE.md), [roadmap](ROADMAP.md), [feasibility](docs/research/FEASIBILITY.md) and [Phase 1 results](docs/research/POC_RESULTS.md). The adapted [shadcn/ui button](https://ui.shadcn.com/r/styles/new-york-v4/button.json) carries its [MIT license](src/components/ui/LICENSE.md).
