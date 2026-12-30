"""Arch experiment for small, reviewed synthetic Python cases only."""
import os
import selectors
import subprocess
import fcntl
import time
import uuid
from pathlib import Path
from dataclasses import dataclass

CAP = 65536
# Source travels via an anonymous input file, never in argv.
BOOT = """
import sys
n = int(sys.stdin.buffer.readline())
code = sys.stdin.buffer.read(n)
exec(compile(code, '<case>', 'exec'), {'__name__': '__main__'})
"""


@dataclass
class Result:
    status: str
    exit_code: int
    stdout: bytes
    stderr: bytes


def run(source, stdin=b"", timeout=4):
    code = source.encode()
    if len(code) + len(stdin) > CAP or not 0 < timeout <= 5:
        raise ValueError("case outside experiment limits")
    unit = "forces-" + uuid.uuid4().hex + ".service"
    props = ["MemoryMax=128M", "MemorySwapMax=0", "TasksMax=12", "CPUQuota=100%",
             "RuntimeMaxSec=6", "TimeoutStopSec=1", "KillMode=control-group",
             "NoNewPrivileges=yes", "LimitCORE=0", "LimitNOFILE=64", "LimitCPU=5",
             "LimitFSIZE=65536", "SystemCallErrorNumber=EPERM", "SystemCallFilter=~connect listen accept accept4"]
    command = ["/usr/bin/systemd-run", "--user", "--quiet", "--pipe", "--wait",
               "--collect", "--unit", unit, *["-p" + p for p in props],
               "/usr/bin/bwrap", "--unshare-all", "--die-with-parent", "--new-session",
               "--cap-drop", "ALL", "--clearenv", "--setenv", "HOME", "/tmp",
               "--ro-bind", "/usr/bin/python3", "/usr/bin/python3",
               "--ro-bind", "/usr/lib", "/usr/lib", "--symlink", "usr/lib", "/lib64",
               "--symlink", "usr/lib", "/lib", "--dev", "/dev", "--proc", "/proc",
               "--size", "8388608", "--tmpfs", "/tmp", "--chdir", "/tmp",
               "/usr/bin/python3", "-I", "-B", "-S", "-c", BOOT]
    out, err = bytearray(), bytearray()
    status = "exit"
    with os.fdopen(os.memfd_create("case", os.MFD_ALLOW_SEALING | os.MFD_CLOEXEC), "wb") as data, selectors.DefaultSelector() as streams:
        data.write(str(len(code)).encode() + b"\n" + code + stdin)
        data.seek(0)
        fcntl.fcntl(data, fcntl.F_ADD_SEALS, fcntl.F_SEAL_WRITE | fcntl.F_SEAL_GROW | fcntl.F_SEAL_SHRINK)
        job = subprocess.Popen(command, stdin=data, stdout=subprocess.PIPE,
                               stderr=subprocess.PIPE)
        streams.register(job.stdout, selectors.EVENT_READ, out)
        streams.register(job.stderr, selectors.EVENT_READ, err)
        deadline = time.monotonic() + timeout
        try:
            while streams.get_map():
                remaining = deadline - time.monotonic()
                if remaining <= 0:
                    raise subprocess.TimeoutExpired("case", timeout)
                for key, _ in streams.select(remaining):
                    chunk = os.read(key.fd, 8192)
                    if not chunk:
                        streams.unregister(key.fileobj)
                    elif len(key.data) + len(chunk) > CAP:
                        key.data.extend(chunk[:CAP - len(key.data)])
                        raise OverflowError
                    else:
                        key.data.extend(chunk)
            job.wait(timeout=max(0, deadline - time.monotonic()))
        except subprocess.TimeoutExpired:
            status = "timeout"
        except OverflowError:
            status = "output limit"
        finally:
            job.stdout.close()
            job.stderr.close()
            if job.poll() is None:
                try:
                    subprocess.run(["/usr/bin/systemctl", "--user", "stop", unit],
                                   capture_output=True, timeout=3)
                finally:
                    job.wait(timeout=9)
    if status != "exit":
        uid = os.getuid()
        subtree = Path(f"/sys/fs/cgroup/user.slice/user-{uid}.slice/user@{uid}.service")
        if not subtree.is_dir() or any(subtree.rglob(unit)):
            raise RuntimeError("unit cleanup unconfirmed")
    return Result(status, job.returncode, bytes(out), bytes(err))


if __name__ == "__main__":
    print(run("print(input())", b"sample\n"))
