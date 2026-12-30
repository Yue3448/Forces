#!/bin/bash
# Exercise the standard installation without modifying the current user's files.
set -euo pipefail
cd "$(dirname "$0")/../.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
export HOME="$tmp/guest user" XDG_DATA_HOME="$tmp/custom data"
entry="$XDG_DATA_HOME/applications/forces.desktop"
binary="$HOME/.local/bin/forces"
store="$XDG_DATA_HOME/app.forces.desktop"
mkdir -p "$store"
touch "$store/keep"
for pass in 1 2; do
    python3 packaging/linux/install.py
    desktop-file-validate "$entry"
    grep -Fx "Exec=\"$binary\"" "$entry"
    grep -Fx "Icon=$XDG_DATA_HOME/icons/hicolor/512x512/apps/forces.png" "$entry"
    test -x "$binary"
    cmp "$binary" src-tauri/target/release/forces
    for size in 16 32 48 64 128 256 512; do
        icon="$XDG_DATA_HOME/icons/hicolor/${size}x$size/apps/forces.png"
        rsvg-convert -w "$size" -h "$size" src-tauri/icons/forces.svg | cmp - "$icon"
    done
done
python3 packaging/linux/install.py --uninstall
test ! -e "$binary"
test ! -e "$entry"
test -z "$(find "$XDG_DATA_HOME/icons" -name forces.png)"
test -f "$store/keep"
