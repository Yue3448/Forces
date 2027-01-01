"""Private WakaTime adapter. No source, secret or CLI output crosses IPC."""

import hashlib
import io
import json
import os
from pathlib import Path
import platform
import re
import subprocess as sp
import sys
import tempfile
import urllib.request
import zipfile

BASE = Path.home() / ".local/share/app.forces.desktop/activity"
NAME = "wakatime-cli-linux-amd64"
URL = f"https://github.com/wakatime/wakatime-cli/releases/download/v2.28.5/{NAME}.zip"
SHA = "5f7cb14209d955ac8c87666c87325885fdfa9e742cc69f3f73ccf7c266996e61"
SECRET = ["/usr/bin/secret-tool"]
ATTRS = ["application", "app.forces.desktop", "service", "wakatime"]


def find():
    folders = [
        BASE,
        Path(os.getenv("WAKATIME_HOME") or Path.home() / ".wakatime"),
        Path.home() / ".wakatime",
        Path.home() / ".local/bin",
        *(Path(p) for p in os.get_exec_path() if p.startswith("/")),
    ]
    for folder in folders:
        for name in ("wakatime-cli", NAME, "wakatime-cli-linux-arm64"):
            path = folder / name
            if (
                path.is_file()
                and os.access(path, os.X_OK)
                and path.stat().st_uid in (0, os.getuid())
                and not path.stat().st_mode & 0o022
            ):
                return path
    return None


def install():
    if platform.machine() != "x86_64":
        return "Install manually"
    with urllib.request.urlopen(URL, timeout=30) as resp:
        data = resp.read(32 * 1024**2)
    if hashlib.sha256(data).hexdigest() != SHA:
        return "Checksum failed"
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        binary = archive.read(NAME)
    with tempfile.NamedTemporaryFile(dir=BASE, delete=False) as tmp:
        tmp.write(binary)
        os.fchmod(tmp.fileno(), 0o700)
    os.replace(tmp.name, BASE / "wakatime-cli")
    return "Installed"


def configure():
    prompt = sp.run(
        [
            "/usr/bin/zenity",
            "--entry",
            "--hide-text",
            "--title=Forces",
            "--text=WakaTime API key • save in Secret Service",
        ],
        capture_output=True,
        timeout=180,
    )
    if prompt.returncode:
        return "Cancelled"
    key = prompt.stdout.strip()
    if not re.fullmatch(rb"[A-Za-z0-9_-]{32,128}", key):
        return "Check key format"
    sp.run(
        [*SECRET, "store", "--label=Forces WakaTime", *ATTRS],
        input=key,
        check=True,
        timeout=30,
    )
    return "Key saved"


def heartbeat(cli, req):
    lang = req["language"]
    ext = {"Python": "py", "Kotlin": "kt"}[lang]
    if not re.fullmatch("[a-f0-9]{16}", req["file"]):
        raise ValueError()
    project = req["project"].strip() or "Forces"
    if len(project) > 64 or not project.isprintable():
        return "Invalid project"
    # Real file for CLI existence checks, deliberately empty.
    entity = BASE / (req["file"] + "." + ext)
    with os.fdopen(
        os.open(entity, os.O_NOFOLLOW | os.O_CREAT | os.O_RDONLY | os.O_NONBLOCK, 0o600)
    ) as marker:
        if not entity.is_file() or os.fstat(marker.fileno()).st_size:
            raise ValueError()
    args = [
        cli,
        "--plugin",
        "Forces/0.3.0 forces-wakatime/1.0.0",
        "--entity",
        entity,
        "--language",
        lang,
        "--alternate-project=" + project,
        "--log-to-stdout",
        "--sync-ai-disabled",
        "--hide-project-folder",
        "--timeout",
        "8",
        "--verbose=false",
        "--send-diagnostics-on-errors=false",
    ]
    if req["write"]:
        args.append("--write")
    env = os.environ.copy()
    descriptors = ()
    if req["vault"]:
        key = sp.run(
            [*SECRET, "lookup", *ATTRS], capture_output=True, timeout=15
        ).stdout.strip()
        if not re.fullmatch(rb"[A-Za-z0-9_-]{32,128}", key):
            return "Unlock or set key"
        fd = os.memfd_create("settings")
        descriptors = (fd,)
        os.write(fd, b"[settings]\napi_key = " + key + b"\n")
        os.lseek(fd, 0, 0)
        args.extend(["--config", f"/proc/self/fd/{fd}"])
        env = dict(HOME=str(BASE), WAKATIME_HOME=str(BASE), PATH="/usr/bin")
    try:
        result = sp.run(
            args,
            pass_fds=descriptors,
            env=env,
            stdout=sp.DEVNULL,
            stderr=sp.DEVNULL,
            timeout=40,
            cwd=BASE,
        )
    finally:
        for fd in descriptors:
            os.close(fd)
    return {
        0: "CLI OK",
        102: "Offline · check queue",
        103: "Check key",
        104: "Check config",
    }.get(result.returncode, "CLI error")


def handle(req):
    os.umask(0o077)
    action = req["action"]
    if action == "dashboard":
        sp.run(
            ["/usr/bin/xdg-open", "https://wakatime.com/dashboard"],
            check=True,
            timeout=15,
        )
        return "Dashboard opened"
    if action == "configure":
        return configure()
    if action == "forget":
        sp.run([*SECRET, "clear", *ATTRS], check=True, timeout=15)
        return "Key removed"
    cli = find()
    if action == "discover":
        return "CLI found" if cli else "CLI missing"
    BASE.mkdir(parents=True, exist_ok=True, mode=0o700)
    if (
        BASE.is_symlink()
        or BASE.stat().st_uid != os.getuid()
        or BASE.stat().st_mode & 0o077
    ):
        raise ValueError()
    if action == "install":
        return install()
    if action == "beat" and cli:
        return heartbeat(cli, req)
    return "CLI missing"


if __name__ == "__main__":
    print(json.dumps(handle(json.load(sys.stdin))))
