"""Offline fixtures. Host execution must be explicitly opted into."""

from pathlib import Path
import os
import subprocess as sp
import tempfile
import unittest
from unittest.mock import patch
import runner
import waka


class Helpers(unittest.TestCase):
    def test_metadata_only(self):
        with (
            tempfile.TemporaryDirectory() as root,
            patch.object(waka, "BASE", Path(root)),
            patch.object(waka.sp, "run") as call,
        ):
            call.return_value.returncode = 102
            req = dict(
                file="1234567890abcdef",
                language="Kotlin",
                project="Example",
                write=True,
                vault=False,
                source="synthetic draft",
            )
            self.assertIn("Offline", waka.heartbeat("cli", req))
            args = call.call_args.args[0]
            self.assertNotIn(req["source"], str(args))
            self.assertIn("--write", args)
            self.assertIn("--sync-ai-disabled", args)
            self.assertEqual(call.call_args.kwargs["stdout"], sp.DEVNULL)
            entity = args[args.index("--entity") + 1]
            self.assertEqual(entity.suffix, ".kt")
            self.assertEqual(entity.read_bytes(), b"")
            with self.assertRaises(ValueError):
                waka.heartbeat("cli", dict(req, file="../invalid"))

    def test_bad_checksum(self):
        with (
            patch.object(waka.urllib.request, "urlopen") as download,
            patch.object(waka.platform, "machine", return_value="x86_64"),
        ):
            download.return_value.__enter__.return_value.read.return_value = (
                b"not an archive"
            )
            self.assertEqual(waka.install(), "Checksum failed")

    def test_no_fallback(self):
        self.assertNotIn("python", runner.discover({"python": "./python3"}))
        with (
            patch.object(runner.sp, "Popen", side_effect=FileNotFoundError) as launch,
            self.assertRaises(FileNotFoundError),
        ):
            runner.run(case("print(1)"))
        self.assertEqual(launch.call_count, 1)
        self.assertEqual(launch.call_args.args[0][0], "/usr/bin/systemd-run")

    def test_compiler(self):
        with (
            patch.object(
                runner,
                "discover",
                return_value={
                    "java": "/usr/lib/jvm/test/bin/java",
                    "compiler": "/usr/bin/kotlinc",
                },
            ),
            patch.object(Path, "is_file", return_value=True),
            patch.object(
                runner,
                "stage",
                side_effect=[("exit 0", b"binary", b""), ("exit 0", b"2", b"")],
            ) as stage,
        ):
            runner.run(
                dict(
                    case("fun main() {}"),
                    language="Kotlin",
                    target="17",
                    warnings="-Werror",
                )
            )
            first, second = stage.call_args_list
            self.assertIn("-Werror", first.args[1])
            self.assertEqual(second.args[2], b"binary")
            self.assertNotIn("fun main()", str(first.args[1]))


def case(source):
    return dict(language="Python", source=source, input="12\n", seconds=2)


@unittest.skipUnless(os.getenv("FORCES_TEST_RUNNER") == "1", "needs host sandbox")
class Sandbox(unittest.TestCase):
    def test_io_and_boundaries(self):
        status, out, err = runner.run(
            case("""import os,sys,socket
assert not os.path.exists('/home') and not os.path.exists('/run/user')
assert 'DBUS_SESSION_BUS_ADDRESS' not in os.environ
assert socket.socket().connect_ex(('127.0.0.1',1))==1
print(input())
print('diagnostic',file=sys.stderr)""")
        )
        self.assertEqual((status, out, err), ("exit 0", b"12\n", b"diagnostic\n"))

    def test_output(self):
        self.assertEqual(runner.run(case("print('x'*200000)"))[0], "output limit")

    def test_descendants(self):
        self.assertEqual(
            runner.run(case("import os,time;os.fork();time.sleep(10)"))[0], "timeout"
        )

    @unittest.skipUnless(
        {"java", "compiler"} <= runner.discover({}).keys(),
        "needs system Kotlin and Java",
    )
    def test_kotlin(self):
        req = dict(
            case("fun main() { println(readln()) }"),
            language="Kotlin",
            target="17",
            seconds=5,
        )
        self.assertEqual(runner.run(req), ("exit 0", b"12\n", b""))
