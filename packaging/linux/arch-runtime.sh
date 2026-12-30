#!/bin/sh
set -eu
runtime="$HOME/.local/lib/forces"
exec /usr/bin/bwrap --bind / / --dev-bind /dev /dev \
    --overlay-src "$runtime/usr" --overlay-src /usr --ro-overlay /usr \
    "$runtime/forces" "$@"
