#!/bin/sh
set -eu
cd "$(dirname "$0")/../../src-tauri/icons"
for size in 16 32 48 64 128 256 512; do
    rsvg-convert -w "$size" -h "$size" forces.svg -o "${size}x$size.png"
done
mv 512x512.png icon.png
