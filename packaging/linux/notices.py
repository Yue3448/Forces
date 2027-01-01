"""Collect third-party notices from installed production dependencies."""

import json
import os
from pathlib import Path
import subprocess
import sys

PREFIXES = ("license", "licence", "copying", "notice", "copyright", "unlicense", "ofl")


def notice(name, license_id, folder):
    print(f"\n{name} {license_id}".rstrip())
    if not folder.is_dir():
        return
    for path in sorted(folder.iterdir()):
        if path.is_file() and not path.is_symlink() and path.name.lower().startswith(PREFIXES):
            print(path.read_text(encoding="utf-8", errors="replace"))


def app_version():
    env_ver = os.environ.get("VITE_FORCES_VERSION", "").strip()
    if env_ver:
        return env_ver
    pkg_json = Path("package.json")
    if pkg_json.is_file():
        return json.loads(pkg_json.read_text(encoding="utf-8"))["version"]
    raise SystemExit("Set VITE_FORCES_VERSION or run from the repository root containing package.json")


def main():
    version = app_version()
    print(f"Forces {version} — third-party notices\n\nshadcn/ui")
    print(Path("src/components/ui/LICENSE.md").read_text(encoding="utf-8"))

    lock = json.loads(Path("package-lock.json").read_text(encoding="utf-8"))
    for path, meta in lock.get("packages", {}).items():
        if path and not meta.get("dev") and Path(path).is_dir():
            name = path.split("node_modules/")[-1]
            pkg_ver = meta.get("version", "unknown")
            notice(f"{name} {pkg_ver}", meta.get("license", ""), Path(path))

    cargo = Path(os.environ.get("CARGO_HOME") or (Path.home() / ".cargo"))
    tree = subprocess.check_output(
        [
            "cargo",
            "tree",
            "--locked",
            "--offline",
            "--prefix",
            "none",
            "--manifest-path",
            "src-tauri/Cargo.toml",
            "--edges",
            "normal",
            "--features",
            "custom-protocol",
            "--format",
            "{p} {l}",
        ],
        text=True,
    )
    seen = set()
    for raw in sorted(set(tree.replace(" (*)", "").splitlines())):
        line = raw.strip()
        if not line:
            continue
        parts = line.split()
        if len(parts) < 2:
            continue
        name, crate_ver, *rest = parts
        if name == "forces" or (name, crate_ver) in seen:
            continue
        seen.add((name, crate_ver))
        # Strip optional trailing markers such as "(proc-macro)" before license text.
        license_tokens = [tok for tok in rest if not (tok.startswith("(") and tok.endswith(")"))]
        ver_dir = crate_ver.lstrip("v")
        matches = sorted(cargo.glob(f"registry/src/*/{name}-{ver_dir}"))
        if not matches:
            print(
                f"Warning: could not locate crate sources for {name} {crate_ver} under {cargo}/registry/src",
                file=sys.stderr,
            )
            raise SystemExit(1)
        notice(f"{name} {crate_ver}", " ".join(license_tokens), matches[0])


if __name__ == "__main__":
    main()
