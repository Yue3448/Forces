"""Embedded supervisor. Only fixed launchers run outside the job namespaces."""

import fcntl
import json
import os
import select
import selectors
import subprocess as sp
import sys
import time
import uuid
from pathlib import Path

PY = "/usr/bin/python3"
CAP = 65536
TOOLS = {"python": "python3", "pypy": "pypy3", "java": "java", "compiler": "kotlinc"}
ROOTS = ("/usr/bin", "/usr/lib", "/usr/share/kotlin", "/opt/kotlin")


def discover(options):
    found = {}
    for key, name in TOOLS.items():
        path = Path(options.get(key) or "/usr/bin/" + name)
        if path.is_absolute() and path.name.startswith(name) and path.is_file():
            real = path.resolve()
            if (
                any(real.is_relative_to(root) for root in ROOTS)
                and os.access(real, os.X_OK)
                and real.stat().st_uid
                in (0, 65534)  # Namespace overflow UID. Host guard checks ownership.
                and not real.stat().st_mode & 0o022
            ):
                found[key] = str(real)
    return found


# Check the actual service's controller values before admitting code.
GUARD = """
import os,sys,pathlib
group = pathlib.Path('/sys/fs/cgroup' + pathlib.Path('/proc/self/cgroup').read_text().strip().split('::')[1])
def read(name): return (group/name).read_text().strip()
q,p = read('cpu.max').split()
if (int(read('memory.max')) > 1024**3 or read('memory.swap.max') != '0'
    or int(read('pids.max')) > 64 or int(q)>int(p)
    or not (group/'cgroup.kill').exists()): sys.exit(125)
# Validate the actual host runtime and all read-only mounts in the service's namespace.
for i, arg in enumerate(sys.argv):
    if arg == '--ro-bind':
        source = pathlib.Path(sys.argv[i+1]).resolve(strict=True)
        for part in (source, *source.parents):
            st = part.stat()
            if st.st_uid != 0 or st.st_mode & 0o022: sys.exit(125)
os.execv(sys.argv[1], sys.argv[1:])
"""

# The sealed file contains a length-prefixed source or artifact and case input.
BOOT = """
import os,sys,subprocess,pathlib
mode, *args = sys.argv[1:]
os.write(2, b"FORCES-BOOT\\n")
with open(0,'rb', buffering=0,closefd=False) as data:
    pathlib.Path(mode).write_bytes(data.read(int(data.readline())))
if mode == 'Main.kt':
    subprocess.run(args,stdout=2,check=True)
    sys.stdout.buffer.write(pathlib.Path('main.jar').read_bytes())
else:
    os.execv(args[0],args)
"""


class CleanupError(RuntimeError):
    pass


def stage(mode, args, payload, case, seconds, mounts=(), *, cancelled=None, end=None):
    unit = "forces-" + uuid.uuid4().hex + ".service"
    props = [
        "MemoryMax=1G",
        "MemorySwapMax=0",
        "TasksMax=64",
        "CPUQuota=100%",
        f"RuntimeMaxSec={seconds + 1}",
        "TimeoutStopSec=1",
        "KillMode=control-group",
        "NoNewPrivileges=yes",
        "LimitCORE=0",
        "LimitNOFILE=256",
        f"LimitCPU={seconds}",
        "LimitFSIZE=16777216",
        "SystemCallErrorNumber=EPERM",
        "SystemCallFilter=~connect listen accept accept4",
    ]
    command = [
        "/usr/bin/systemd-run",
        "--user",
        "--quiet",
        "--pipe",
        "--wait",
        "--collect",
        "--unit",
        unit,
        *["-p" + p for p in props],
        PY,
        "-IS",
        "-c",
        GUARD,
        "/usr/bin/bwrap",
        "--unshare-all",
        "--die-with-parent",
        "--new-session",
        "--cap-drop",
        "ALL",
        "--clearenv",
        "--setenv",
        "HOME",
        "/tmp",
        "--setenv",
        "LANG",
        "C.UTF-8",
        "--ro-bind",
        PY,
        PY,
        "--ro-bind",
        "/usr/lib",
        "/usr/lib",
        "--symlink",
        "usr/lib",
        "/lib64",
        "--symlink",
        "usr/lib",
        "/lib",
        "--dev",
        "/dev",
        "--proc",
        "/proc",
        "--size",
        "67108864",
        "--tmpfs",
        "/tmp",
        "--chdir",
        "/tmp",
        *mounts,
        PY,
        "-ISB",
        "-c",
        BOOT,
        mode,
        *args,
    ]
    marker = b"FORCES-BOOT\n"
    out, err = bytearray(), bytearray()
    status = "exit"
    with (
        os.fdopen(os.memfd_create("case", os.MFD_ALLOW_SEALING), "wb") as data,
        selectors.DefaultSelector() as streams,
    ):
        data.write(str(len(payload)).encode() + b"\n" + payload + case)
        data.seek(0)
        fcntl.fcntl(
            data,
            fcntl.F_ADD_SEALS,
            fcntl.F_SEAL_WRITE | fcntl.F_SEAL_GROW | fcntl.F_SEAL_SHRINK,
        )
        job = sp.Popen(command, stdin=data, stdout=sp.PIPE, stderr=sp.PIPE)
        streams.register(job.stdout, selectors.EVENT_READ, out)
        streams.register(job.stderr, selectors.EVENT_READ, err)
        deadline = time.monotonic() + seconds
        try:
            while streams.get_map() or job.poll() is None:
                if cancelled and cancelled():
                    status = "cancelled"
                    break
                if end is not None and time.monotonic() >= end:
                    status = "suite timeout"
                    break
                remaining = deadline - time.monotonic()
                if remaining <= 0:
                    raise sp.TimeoutExpired("case", seconds)
                if not streams.get_map():
                    try:
                        job.wait(timeout=min(remaining, 0.05))
                    except sp.TimeoutExpired:
                        pass
                    continue
                for key, _ in streams.select(min(remaining, 0.05)):
                    chunk = os.read(key.fd, 8192)
                    limit = (
                        16 * 1024**2 if mode == "Main.kt" and key.data is out else CAP
                    )
                    if key.data is err:
                        limit += len(marker)
                    if not chunk:
                        streams.unregister(key.fileobj)
                    elif len(key.data) + len(chunk) > limit:
                        key.data.extend(chunk[: limit - len(key.data)])
                        raise OverflowError
                    else:
                        key.data.extend(chunk)
        except sp.TimeoutExpired:
            status = "timeout"
        except OverflowError:
            status = "output limit"
        finally:
            job.stdout.close()
            job.stderr.close()
            try:
                if job.poll() is None:
                    sp.run(
                        ["/usr/bin/systemctl", "--user", "stop", unit],
                        check=False,
                        capture_output=True,
                        timeout=4,
                    )
                    job.wait(timeout=seconds + 3)
                uid = os.getuid()
                subtree = Path(
                    f"/sys/fs/cgroup/user.slice/user-{uid}.slice/user@{uid}.service"
                )
                if not subtree.is_dir() or any(subtree.rglob(unit)):
                    raise CleanupError()
            except (OSError, sp.TimeoutExpired) as exc:
                raise CleanupError() from exc
    if not err.startswith(marker):
        if status == "exit":
            status = "sandbox unavailable"
        return status, b"", b""
    return (
        status if status != "exit" else f"exit {job.returncode}",
        out,
        err[len(marker) :],
    )


def prepare(req, source, compile_stage):
    tools = discover(req)
    if req["language"] == "Python":
        runtime = req.get("runtime") or "python3"
        if runtime == "python3":
            key = "python"
        elif runtime == "pypy3":
            key = "pypy"
        else:
            raise ValueError()
        path = tools[key]
        return (
            "main.py",
            [path, "-ISB", "main.py"],
            source,
            ["--ro-bind", path, path]
            if path.startswith("/usr/bin/") and path != PY
            else [],
        )
    target = req["target"]
    if target not in ("1.8", "17", "21") or req["language"] != "Kotlin":
        raise ValueError()
    home = str(Path(tools["compiler"]).parents[1])
    if home == "/usr":
        home = "/usr/share/kotlin"
    config = (Path(tools["java"]).parents[1] / "conf").resolve()
    extra = (
        ["--ro-bind", str(config), str(config)]
        if config.parent == Path("/etc") and config.name.startswith("java")
        else []
    )
    if not Path(home, "lib/kotlin-compiler.jar").is_file():
        raise ValueError()
    jvm = [tools["java"], "-XX:ActiveProcessorCount=1", "-Xmx512m", "-XX:-UsePerfData"]
    compiler = [
        *jvm,
        "-Dkotlin.home=" + home,
        "-cp",
        home + "/lib/*",
        "org.jetbrains.kotlin.cli.jvm.K2JVMCompiler",
        "Main.kt",
        "-jvm-target",
        target,
        "-include-runtime",
        "-d",
        "main.jar",
    ]
    warnings = req.get("warnings", "Default")
    if warnings in ("-Werror", "-nowarn"):
        compiler.append(warnings)
    elif warnings != "Default":
        raise ValueError()
    result, jar, _ = compile_stage(
        "Main.kt", compiler, source, b"", 30, [*extra, "--ro-bind", home, home]
    )
    if result != "exit 0":
        return None
    return "main.jar", [*jvm, "-jar", "main.jar"], jar, extra


def suite(req, emit, cancelled):
    end = time.monotonic() + 60
    if req.get("language") not in ("Python", "Kotlin"):
        return "invalid suite"
    if req.get("language") == "Python" and req.get("runtime") not in (
        "python3",
        "pypy3",
    ):
        return "invalid suite"
    if req.get("language") == "Kotlin" and (
        req.get("runtime") is not None or req.get("target") not in ("1.8", "17", "21")
    ):
        return "invalid suite"
    source = req["source"].encode()
    inputs = req["inputs"]
    if (
        not isinstance(inputs, list)
        or not 1 <= len(inputs) <= 20
        or req["seconds"] not in (2, 5, 10)
        or any(
            not isinstance(i, str) or len(source) + len(i.encode()) > CAP
            for i in inputs
        )
    ):
        return "invalid suite"
    remaining = 1024 * 1024

    def execute(index, mode, args, payload, case, seconds, mounts):
        nonlocal remaining
        if cancelled():
            return "cancelled", b"", b""
        if time.monotonic() >= end:
            return "suite timeout", b"", b""
        emit({"kind": "start", "index": index})
        before = time.monotonic()
        status, out, err = stage(
            mode, args, payload, case, seconds, mounts, cancelled=cancelled, end=end
        )
        elapsed = round((time.monotonic() - before) * 1000)
        visible = b"" if index == -1 else out
        remaining -= len(visible) + len(err)
        if remaining < 0:
            status, visible, err = "suite output limit", b"", b""
        try:
            output = visible.decode()
        except UnicodeDecodeError:
            output = visible.decode(errors="replace")
            if status == "exit 0":
                status = "invalid UTF-8"
        emit(
            {
                "kind": "result",
                "index": index,
                "status": status,
                "ms": elapsed,
                "output": output,
                "error": err.decode(errors="replace"),
            }
        )
        return status, out, err

    fatal = ("cancelled", "suite timeout", "suite output limit", "sandbox unavailable")
    build_status = None

    def compile_stage(*args):
        nonlocal build_status
        result = execute(-1, *args)
        build_status = result[0]
        return result

    try:
        program = prepare(req, source, compile_stage)
    except KeyError:
        return "missing runtime"
    if program is None:
        return build_status if build_status in fatal else "compile failed"
    mode, args, payload, mounts = program
    for index, value in enumerate(inputs):
        status, _, _ = execute(
            index, mode, args, payload, value.encode(), req["seconds"], mounts
        )
        if status in fatal:
            return status
    return "finished"


def run(req):
    # Single-case adapter for offline fixtures.
    source, case = req["source"].encode(), req["input"].encode()
    if len(source) + len(case) > CAP or req["seconds"] not in (2, 5, 10):
        raise ValueError()
    build = []

    def compile_stage(*args):
        build.append(stage(*args))
        return build[0]

    program = prepare(req, source, compile_stage)
    if program is None:
        return "compile " + build[0][0], b"", build[0][2]
    mode, args, payload, mounts = program
    return stage(mode, args, payload, case, req["seconds"], mounts)


if __name__ == "__main__":
    req = json.loads(sys.stdin.buffer.readline())
    if req["action"] == "discover":
        print(json.dumps(discover(req)))
    elif req["action"] == "suite":
        # The parent holds the pipe open. EOF also stops scheduling on app exit.
        def stopping():
            return bool(select.select([sys.stdin], [], [], 0)[0])

        def send(message):
            print(json.dumps(message), flush=True)

        try:
            outcome = suite(req, send, stopping)
        except CleanupError:
            outcome = "cleanup unconfirmed"
        except (ValueError, KeyError, TypeError, AttributeError):
            outcome = "invalid suite"
        except OSError:
            outcome = "sandbox unavailable"
        send({"kind": "done", "status": outcome})
