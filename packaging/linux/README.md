# Linux Packaging

This directory contains native Linux packaging files and desktop integration helpers for **Forces**.

## Release Assets

The [Linux packages workflow](../../.github/workflows/linux-packages.yml) builds and publishes these assets on `release: [published]` (and validates builds on `workflow_dispatch`):

| Asset | Target | Checksum |
| --- | --- | --- |
| `forces-x86_64.pkg.tar.zst` | Arch Linux x86_64 (`openssl>=4`) | Listed in `SHA256SUMS-linux` |
| `forces-amd64.deb` | Debian 13 amd64 (`libssl3t64`) | Listed in `SHA256SUMS-linux` |
| `SHA256SUMS-linux` | SHA-256 digests for both packages | — |

Verify a download beside `SHA256SUMS-linux`:

```sh
sha256sum --ignore-missing -c SHA256SUMS-linux
```

Do not mix packages across distributions: Arch links against OpenSSL 4 while Debian 13 links against `libssl3t64`.

## Arch Linux

### Install prebuilt release package

```sh
sudo pacman -U ./forces-x86_64.pkg.tar.zst
```

Remove with:

```sh
sudo pacman -R forces
```

### Build and install from a checkout (`makepkg -si`)

`packaging/linux/PKGBUILD` is the checkout-local recipe used by CI and local builds. It expects a prebuilt release binary under `src-tauri/target/release/forces`:

```sh
# Prerequisites: base-devel rust nodejs npm python pkgconf librsvg xdotool desktop-file-utils
npm ci
npm run tauri -- build --no-bundle
cd packaging/linux
makepkg -si
```

Keep `pkgver` aligned with `package.json` and `src-tauri/Cargo.toml` before packaging a new version.

### Optional runtime dependencies

- Local execution & helpers: `python`, `bubblewrap`, `pypy3`, `kotlin`, `jdk-openjdk`
- Desktop & WakaTime integrations: `xdg-utils`, `libsecret`, `zenity`
- External practice toolchains (not yet executed inside Forces): `gcc`, `go`, `rust`

### AUR-readiness checklist

`packaging/linux/PKGBUILD.aur` is a copy-ready source-build template targeting GitHub release tarballs (do not publish to the AUR without explicit approval):

1. Sync `pkgver` (and reset `pkgrel=1`) with the published GitHub tag.
2. Update `license=(...)` to the exact SPDX identifier matching the repository `LICENSE` file (currently `LicenseRef-custom` pending the root `LICENSE` file).
3. Run `updpkgsums` to replace `sha256sums=('SKIP')` with the release tarball checksum.
4. Generate metadata with `makepkg --printsrcinfo > .SRCINFO`.
5. Build in a clean chroot (e.g., `pkgctl build`) and inspect the built package with `namcap`.
6. Verify desktop entry validation (`desktop-file-validate`) and icon installation under `/usr/share/icons/hicolor/`.
7. For a future `-bin` or `-git` package, add `provides=('forces')` and `conflicts=('forces')`.

## Debian 13 / Ubuntu 24.04+

### Install prebuilt release package

```sh
sudo apt install ./forces-amd64.deb
```

Remove with:

```sh
sudo apt remove forces
```

For local Debian builds, run `npm run tauri -- build --bundles deb` on the target distribution (or use `packaging/linux/release.sh debian` inside a Debian 13 container).

## Files in this directory

| File | Purpose |
| --- | --- |
| `PKGBUILD` | Checkout-local Arch Linux recipe (used by `release.sh` and local `makepkg -si`) |
| `PKGBUILD.aur` | Copy-ready AUR source-build template for GitHub release tarballs |
| `debian.control` | Debian `DEBIAN/control` metadata template |
| `forces.desktop` | Shared XDG desktop entry (`Exec=forces`, `Icon=forces`, `StartupWMClass=Forces`) |
| `release.sh` | CI build, packaging, and verification script (`arch` / `debian`) |
| `notices.py` | Third-party license notice collector for npm and Cargo production dependencies |
| `install.py` / `arch-runtime.sh` | User-local installer (`~/.local`) and private Arch WebKit overlay helper |
| `test-install.sh` | Verification script for `install.py` |
| `icons.sh` | Regenerates PNG icons from `src-tauri/icons/forces.svg` |
