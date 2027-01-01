#!/usr/bin/env bash
# Run in a fresh checkout inside the Linux packaging workflow.
set -euo pipefail

version=$(node -p "require('./package.json').version")
tag=${RELEASE_TAG:-}
if [[ ${tag#v} =~ ^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z]+([.-][0-9A-Za-z]+)*)?$ ]]; then
    version=${tag#v}
elif [[ -n $tag ]]; then
    echo "Non-version tag. Using package.json version $version."
fi
# An alphabetic suffix directly following the last digit sorts before the
# final release in pacman. Debian uses a tilde for the same ordering.
arch_version=${version/-/pre.}
arch_version=${arch_version//-/_}
deb_version=${version/-/\~}

npm ci
export VITE_FORCES_VERSION=$version
export RUSTFLAGS="--remap-path-prefix=$HOME=/build -C strip=symbols"
npm run tauri -- build --no-bundle --config "{\"version\":\"$version\"}" -- --locked
python3 packaging/linux/notices.py > packaging/linux/NOTICES
mkdir packages
root=$(mktemp -d)
trap 'rm -rf "$root"' EXIT

case "$1" in
    arch)
        # makepkg refuses root. Stage only the binary, recipe and desktop files.
        stage=$(mktemp -d)
        mkdir -p "$stage"/{packaging/linux,src-tauri/target/release}
        cp packaging/linux/{PKGBUILD,forces.desktop,NOTICES} "$stage/packaging/linux/"
        cp -r src-tauri/icons "$stage/src-tauri/"
        cp src-tauri/target/release/forces "$stage/src-tauri/target/release/"
        cd "$stage/packaging/linux"
        sed -i "s/^pkgver=.*/pkgver=$arch_version/;s/^pkgrel=.*/pkgrel=1/" PKGBUILD
        chown -R builder:builder "$stage"
        runuser -u builder -- makepkg --noconfirm
        cd - >/dev/null
        cp "$stage"/packaging/linux/*.pkg.tar.zst packages/forces-x86_64.pkg.tar.zst
        bsdtar -xf packages/forces-x86_64.pkg.tar.zst -C "$root"
        rm -rf "$stage"
        ;;
    debian)
        mkdir -p "$root"/{DEBIAN,usr/bin,usr/share/{applications,doc/forces}}
        chmod 755 "$root"
        install -m755 src-tauri/target/release/forces "$root/usr/bin/"
        install -m644 packaging/linux/forces.desktop "$root/usr/share/applications/"
        install -m644 packaging/linux/NOTICES "$root/usr/share/doc/forces/copyright"
        for size in 16 32 48 64 128 256 512; do
            icon="${size}x$size.png"
            if (( size == 512 )); then icon=icon.png; fi
            install -Dm644 "src-tauri/icons/$icon" "$root/usr/share/icons/hicolor/${size}x$size/apps/forces.png"
        done
        {
            echo "Version: $deb_version-1"
            echo "Installed-Size: $(du -sk --apparent-size "$root/usr" | cut -f1)"
            cat packaging/linux/debian.control
        } > "$root/DEBIAN/control"
        dpkg-deb --root-owner-group --build "$root" packages/forces-amd64.deb
        dpkg-deb --info packages/forces-amd64.deb
        dpkg-deb -x packages/forces-amd64.deb "$root/check"
        root_check="$root/check"
        ;;
    *) exit 1 ;;
esac

payload=${root_check:-$root}/usr
desktop-file-validate "$payload/share/applications/forces.desktop"
cmp src-tauri/target/release/forces "$payload/bin/forces"
ldd -r "$payload/bin/forces" > "$root/dependencies" 2>&1
if grep -E 'not found|undefined symbol' "$root/dependencies"; then exit 1; fi
