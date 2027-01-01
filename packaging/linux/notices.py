"""Collect notices from installed production dependencies in a clean CI build."""

import json
import os
from pathlib import Path
import subprocess

PREFIXES = ("license", "licence", "copying", "notice", "copyright", "unlicense", "ofl")


def notice(name, license_id, folder):
    print(f"\n{name} {license_id}")
    for path in sorted(folder.iterdir()):
        if path.is_file() and not path.is_symlink() and path.name.lower().startswith(PREFIXES):
            print(path.read_text(errors="replace"))


print(f"Forces {os.environ['VITE_FORCES_VERSION']} — third-party notices\n\nshadcn/ui")
print(Path("src/components/ui/LICENSE.md").read_text())

for path, meta in json.loads(Path("package-lock.json").read_text())["packages"].items():
    if path and not meta.get("dev") and Path(path).exists():
        name = path.split("node_modules/")[-1]
        notice(f"{name} {meta['version']}", meta.get("license", ""), Path(path))

cargo = Path(os.environ.get("CARGO_HOME", Path.home() / ".cargo"))
tree = subprocess.check_output(
    ["cargo", "tree", "--locked", "--offline", "--prefix", "none",
     "--manifest-path", "src-tauri/Cargo.toml", "--edges", "normal",
     "--features", "custom-protocol", "--format", "{p} {l}"],
    text=True,
)
for line in sorted(set(tree.replace(" (*)", "").splitlines())):
    name, version, *license_id = line.split()
    if name != "forces":
        folder = next(cargo.glob(f"registry/src/*/{name}-{version[1:]}"))
        notice(f"{name} {version}", " ".join(license_id), folder)
