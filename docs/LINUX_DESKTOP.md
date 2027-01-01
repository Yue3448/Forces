# Linux desktop integration · 2026-12-30

See [downloads and installation](../README.md#download-forces) for the current Arch Linux and Debian packages. A [user installation](../README.md#install-in-the-linux-application-menu) is also available. Native packages install the same launcher and icons under /usr/share and the executable under /usr/bin. Desktop discovery uses normal XDG paths and distribution cache hooks. No privileged post-install application launch is necessary.

## Window identity

The [Wayland xdg-shell protocol](https://wayland.app/protocols/xdg-shell#xdg_toplevel:request:set_app_id) recommends matching the desktop filename stem to the window app ID. GTK reports `forces` on niri. Tauri uses productName for its Debian desktop filename, so keep that value lowercase. The executable, icon name and desktop stem are all `forces`. The user-visible window title and menu name are **Forces**. Keep the existing Tauri identifier `app.forces.desktop` for the application data directory.

On X11 the GTK instance and class are `forces` and `Forces`. [StartupWMClass](https://specifications.freedesktop.org/desktop-entry/latest/recognized-keys.html) matches the class. GTK handles startup notification. The native window receives multiple small PNGs because the 512px default alone left _NET_WM_ICON absent on Xvfb. Panels and window managers decide where to draw icons. The two requested main categories can place the entry in both menus.

## Release automation

Publish a GitHub Release from a tag such as `v0.3.0` or `v0.3.0-rc.1` pointing to a commit that contains the [Linux packages workflow](../.github/workflows/linux-packages.yml). A version tag supplies the application and package versions. Other tag names use the version in package.json. For example, `v0.3.0-rc.1` becomes `0.3.0pre.rc.1` on Arch and `0.3.0~rc.1` on Debian so both package managers sort the final release higher. Keep the manifests in sync for source builds.

The [published event](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#release) starts both builds for releases and prereleases. A tag push or a draft alone does not publish packages. Each job builds the tagged source with locked dependencies in its own distribution container. Only the upload job has write access. It waits for both builds and attaches `forces-x86_64.pkg.tar.zst`, `forces-amd64.deb` and `SHA256SUMS-linux` to that exact release.

The README uses [GitHub's Latest links](https://docs.github.com/en/repositories/releasing-projects-on-github/linking-to-releases). If a release becomes Latest immediately, the links can return 404 until the upload finishes. For uninterrupted downloads, publish with **Set as the latest release** unchecked, wait for both packages and checksums, then mark the release Latest. Rerun a failed release workflow from Actions to retry the upload. Running **Linux packages → Run workflow** manually checks the build and saves artifacts without changing a release.

## Build local packages

Start with the [build prerequisites](../README.md#build-locally) and `npm ci`. Use a fresh release for the target system. Do not distribute the Arch-built Debian test archive to Ubuntu users.

- **Arch x86_64** — Run `npm run tauri -- build --no-bundle`, then `(cd packaging/linux && makepkg -f)`. This checkout-local PKGBUILD stages the prebuilt binary. Match pkgver to Cargo.toml before packaging a new version. Install with `sudo pacman -U packaging/linux/forces-0.2.0-2-x86_64.pkg.tar.zst`. Remove with `sudo pacman -R forces`.
- **Debian 13 or Ubuntu 24.04+ target** — On the target distribution run `npm run tauri -- build --bundles deb`. Install the resulting [Tauri Debian package](https://v2.tauri.app/distribute/debian/) with `sudo apt install ./src-tauri/target/release/bundle/deb/forces_0.2.0_amd64.deb` on amd64. Remove with `sudo apt remove forces`. The config adds libssl3t64 to Tauri's GTK and WebKit dependencies.
- **Optional [AppImage](https://v2.tauri.app/distribute/appimage/)** — Run `npm run tauri -- build --bundles appimage` on the oldest intended Ubuntu baseline with system WebKitGTK. Tauri downloads packaging tools. Check the output under src-tauri/target/release/bundle/appimage before use. A standalone file requires separate desktop integration. Delete the file to remove it. This target remains unverified.

## Private Arch runtime

Prefer distro-managed dependencies. The development host lacks system WebKitGTK. For this host only, `python3 packaging/linux/install.py --arch-runtime /path/to/extracted/usr` copies the release and a version-specific subset of trusted, locally extracted Arch files into ~/.local/lib/forces. Use matching WebKitGTK 4.1, JavaScriptCore, libjxl, libmanette, enchant, woff2 and xdg-dbus-proxy files as listed in install.py. The installed shell launcher uses bubblewrap to expose those helpers in a read-only /usr overlay for that process. It needs working user namespaces and overlay support. It does not turn off WebKit sandboxing. The overlay supplies dependencies only and provides no additional isolation guarantee.

Private libraries receive no automatic security updates. Refresh them from verified distro packages with the same install option. Use the standard uninstall command before switching to system libraries. Neither native package includes this overlay.

## Checks

After building, run `bash packaging/linux/test-install.sh` with desktop-file-utils and rsvg-convert. This tests paths with spaces, a custom XDG directory, upgrades, SVG rendering, desktop validation and preservation of user data on uninstall. For a graphical check, start Forces from the menu, inspect `niri msg windows` on niri or select the window with `xprop WM_CLASS _NET_WM_ICON` on X11. Check the launcher, task switcher, dock and decorations separately where present. See [actual test coverage](../PROGRESS.md).
