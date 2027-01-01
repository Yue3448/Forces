#!/usr/bin/env bash
# Run in a fresh checkout inside the Linux packaging workflow.
set -euo pipefail

distro=${1:-}
case "$distro" in
    arch|debian) ;;
    *)
        echo "Usage: $0 <arch|debian>" >&2
        exit 1
        ;;
esac

version=$(node -p "require('./package.json').version")
tag=${RELEASE_TAG:-}
if [[ ${tag#v} =~ ^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z]+([.-][0-9A-Za-z]+)*)?$ ]]; then
    version=${tag#v}
elif [[ -n $tag ]]; then
    echo "Non-version tag '$tag'. Using package.json version $version."
fi

# An alphabetic suffix directly following the last digit sorts before the
# final release in pacman. Debian uses a tilde for the same ordering.
arch_version=${version/-/pre.}
arch_version=${arch_version//-/_}
deb_version=${version/-/\~}

echo "Building Forces $version for $distro (arch_version=$arch_version, deb_version=$deb_version)"

root=$(mktemp -d)
stage=""
trap 'rm -rf "$root" ${stage:+"$stage"}' EXIT

npm ci
export VITE_FORCES_VERSION=$version
export RUSTFLAGS="--remap-path-prefix=$HOME=/build -C strip=symbols"
npm run tauri -- build --no-bundle --config "{\"version\":\"$version\"}" -- --locked

python3 packaging/linux/notices.py > "$root/NOTICES"
cp "$root/NOTICES" packaging/linux/NOTICES
mkdir -p packages

case "$distro" in
    arch)
        if ! id builder >/dev/null 2>&1; then
            echo "ERROR: user 'builder' is required for non-root makepkg execution." >&2
            exit 1
        fi
        # makepkg refuses root. Stage only the binary, recipe and desktop files.
        stage=$(mktemp -d)
        mkdir -p "$stage"/{packaging/linux,src-tauri/target/release}
        cp packaging/linux/{PKGBUILD,forces.desktop,NOTICES} "$stage/packaging/linux/"
        if [[ -f LICENSE ]]; then
            cp LICENSE "$stage/packaging/linux/LICENSE"
        fi
        cp -r src-tauri/icons "$stage/src-tauri/"
        cp src-tauri/target/release/forces "$stage/src-tauri/target/release/"

        cd "$stage/packaging/linux"
        sed -i "s/^pkgver=.*/pkgver=$arch_version/;s/^pkgrel=.*/pkgrel=1/" PKGBUILD
        chown -R builder:builder "$stage"
        runuser -u builder -- makepkg --noconfirm
        cd - >/dev/null

        shopt -s nullglob
        built_pkgs=("$stage"/packaging/linux/*.pkg.tar.zst)
        shopt -u nullglob
        if (( ${#built_pkgs[@]} != 1 )); then
            echo "ERROR: expected 1 Arch package, found ${#built_pkgs[@]}." >&2
            exit 1
        fi
        cp "${built_pkgs[0]}" packages/forces-x86_64.pkg.tar.zst
        echo "--- Arch .PKGINFO ---"
        bsdtar -xOf packages/forces-x86_64.pkg.tar.zst .PKGINFO
        bsdtar -xf packages/forces-x86_64.pkg.tar.zst -C "$root"
        rm -rf "$stage"
        stage=""
        ;;
    debian)
        mkdir -p "$root"/{DEBIAN,usr/bin,usr/share/{applications,doc/forces}}
        chmod 755 "$root"
        install -m755 src-tauri/target/release/forces "$root/usr/bin/"
        install -m644 packaging/linux/forces.desktop "$root/usr/share/applications/"
        if [[ -f LICENSE ]]; then
            {
                cat LICENSE
                printf '\n---\n\n'
                cat "$root/NOTICES"
            } > "$root/usr/share/doc/forces/copyright"
            chmod 644 "$root/usr/share/doc/forces/copyright"
            install -m644 LICENSE "$root/usr/share/doc/forces/LICENSE"
        else
            install -m644 "$root/NOTICES" "$root/usr/share/doc/forces/copyright"
        fi
        for size in 16 32 48 64 128 256 512; do
            icon="${size}x$size.png"
            if (( size == 512 )); then icon=icon.png; fi
            install -Dm644 "src-tauri/icons/$icon" "$root/usr/share/icons/hicolor/${size}x$size/apps/forces.png"
        done
        install -Dm644 src-tauri/icons/forces.svg "$root/usr/share/icons/hicolor/scalable/apps/forces.svg"
        {
            echo "Version: $deb_version-1"
            echo "Installed-Size: $(du -sk --apparent-size "$root/usr" | cut -f1)"
            cat packaging/linux/debian.control
        } > "$root/DEBIAN/control"
        dpkg-deb --root-owner-group --build "$root" packages/forces-amd64.deb
        echo "--- Debian control ---"
        dpkg-deb --info packages/forces-amd64.deb
        dpkg-deb -x packages/forces-amd64.deb "$root/check"
        root_check="$root/check"
        ;;
esac

payload=${root_check:-$root}/usr
desktop-file-validate "$payload/share/applications/forces.desktop"
cmp src-tauri/target/release/forces "$payload/bin/forces"
if ! ldd -r "$payload/bin/forces" > "$root/dependencies" 2>&1; then
    echo "ERROR: ldd -r failed for $payload/bin/forces:" >&2
    cat "$root/dependencies" >&2
    exit 1
fi
if grep -E 'not found|undefined symbol' "$root/dependencies"; then
    echo "ERROR: unresolved dynamic libraries or symbols detected." >&2
    exit 1
fi

echo "--- Built package ---"
ls -lh packages/
