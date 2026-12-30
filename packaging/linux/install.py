"""Install the production build for the current desktop user."""
import argparse
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

here = Path(__file__).resolve().parent
tauri = here.parents[1] / "src-tauri"
release = tauri / "target/release/forces"
prefix = Path.home() / ".local"
data = Path(os.environ.get("XDG_DATA_HOME") or prefix / "share")
if not data.is_absolute():
    data = prefix / "share"
entry = data / "applications/forces.desktop"
theme = data / "icons/hicolor"
binary = prefix / "bin/forces"
private = prefix / "lib/forces"
icons = {
    theme / f"{n}x{n}/apps/forces.png": tauri / "icons" / (
        "icon.png" if n == 512 else f"{n}x{n}.png"
    )
    for n in (16, 32, 48, 64, 128, 256, 512)
}


def write(path, source, mode=0o644):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        if isinstance(source, Path):
            with source.open("rb") as stream:
                shutil.copyfileobj(stream, tmp)
        else:
            tmp.write(source.encode())
    os.chmod(tmp.name, mode)
    os.replace(tmp.name, path)


def desktop():
    # Escape the argument first, then encode the Desktop Entry string.
    path = str(binary)
    if any(c in path for c in "\n\r="):
        raise SystemExit("Unsupported home directory for desktop Exec")
    for char in '\\"$\x60':
        path = path.replace(char, "\\" + char)
    path = path.replace("\\", "\\\\").replace("%", "%%")
    # Some docks cache a missing theme lookup and display the first letter.
    icon = str(theme / "512x512/apps/forces.png")
    icon = icon.replace("\\", "\\\\").replace("\n", "\\n").replace("\r", "\\r")
    template = (here / "forces.desktop").read_text()
    return template.replace("Icon=forces", f"Icon={icon}").replace(
        'Exec=forces', f'Exec="{path}"'
    )


def install_runtime(usr):
    # Optional Arch-only overlay for a host missing the distro WebKit helpers.
    if not shutil.which("bwrap"):
        raise SystemExit("The private Arch runtime requires bubblewrap")
    root = private / "usr"
    for name in ("libwebkit2gtk-4.1.so.0", "libjavascriptcoregtk-4.1.so.0",
                 "libjxl.so.0.13", "libjxl_cms.so.0.13", "libmanette-0.2.so.0",
                 "libenchant-2.so.2", "libwoff2common.so.1.0.3", "libwoff2dec.so.1.0.3"):
        write(root / "lib" / name, usr / "lib" / name)
    helpers = Path("lib/webkit2gtk-4.1")
    for helper in ("WebKitGPUProcess", "WebKitNetworkProcess", "WebKitWebProcess",
                   "injected-bundle/libwebkit2gtkinjectedbundle.so"):
        write(root / helpers / helper, usr / helpers / helper, 0o755)
    write(root / "bin/xdg-dbus-proxy", usr / "bin/xdg-dbus-proxy", 0o755)
    write(private / "forces", release, 0o755)
    write(binary, here / "arch-runtime.sh", 0o755)


parser = argparse.ArgumentParser(description=__doc__)
actions = parser.add_mutually_exclusive_group()
actions.add_argument("--uninstall", action="store_true")
actions.add_argument("--arch-runtime", type=Path, metavar="EXTRACTED_USR")
args = parser.parse_args()
marker = private / ".local-install"
if marker.is_file() and marker.read_text() != str(data):
    raise SystemExit("Use the original XDG_DATA_HOME to manage this installation.")
if not marker.is_file() and any(p.exists() or p.is_symlink() for p in (entry, binary, private, *icons)):
    raise SystemExit("Unmanaged Forces files exist. Refusing to modify them.")
if args.uninstall:
    for path in (entry, binary, *icons):
        path.unlink(missing_ok=True)
    if marker.is_file():
        shutil.rmtree(private)
else:
    if not release.is_file():
        raise SystemExit("Run npm run tauri -- build --no-bundle first")
    template = desktop()
    if not args.arch_runtime and (private / "usr").exists():
        raise SystemExit("Uninstall the private runtime before switching to system libraries.")
    write(marker, str(data))
    if args.arch_runtime:
        install_runtime(args.arch_runtime)
    else:
        write(binary, release, 0o755)
    for path, source in icons.items():
        write(path, source)
    write(entry, template)
    print(f"Installed {entry}")

for tool, directory, options in [
    ("update-desktop-database", entry.parent, []),
    ("gtk-update-icon-cache", theme, ["-f", "-t"]),
]:
    if directory.exists() and shutil.which(tool):
        subprocess.run([tool, *options, directory], check=False)
