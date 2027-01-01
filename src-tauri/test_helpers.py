"""Offline fixtures. Host execution must be explicitly opted into."""

import os
import subprocess as sp
import tempfile
import unittest
from pathlib import Path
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
            req = {
                "file": "1234567890abcdef",
                "language": "Kotlin",
                "project": "Example",
                "write": True,
                "vault": False,
                "source": "synthetic draft",
            }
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

    def test_python_runtime_selection(self):
        self.assertNotIn("pypy", runner.discover({"pypy": "/usr/bin/python3"}))
        with (
            patch.object(
                runner,
                "discover",
                return_value={"python": "/usr/bin/python3"},
            ),
            patch.object(runner, "stage") as stage,
            self.assertRaises(KeyError),
        ):
            runner.run(dict(case("print(1)"), runtime="pypy3"))
        stage.assert_not_called()
        with (
            patch.object(
                runner,
                "discover",
                return_value={
                    "python": "/usr/bin/python3",
                    "pypy": "/usr/bin/pypy3",
                },
            ),
            patch.object(
                runner, "stage", return_value=("exit 0", b"12\n", b"")
            ) as stage,
        ):
            runner.run(dict(case("print(input())"), runtime="pypy3"))
        args = stage.call_args.args[1]
        mounts = stage.call_args.args[5]
        self.assertEqual(args, ["/usr/bin/pypy3", "-ISB", "main.py"])
        self.assertEqual(mounts, ["--ro-bind", "/usr/bin/pypy3", "/usr/bin/pypy3"])
        with self.assertRaises(ValueError):
            runner.run(dict(case("print(1)"), runtime="unknown"))


def case(source):
    return {"language": "Python", "source": source, "input": "12\n", "seconds": 2}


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


class Suites(unittest.TestCase):
    def setUp(self):
        self.events = []
        self.req = {
            "language": "Python",
            "runtime": "python3",
            "source": "print(input())",
            "inputs": ["1", "2"],
            "seconds": 2,
        }

    def launch(self, **options):
        return runner.suite({**self.req, **options}, self.events.append, lambda: False)

    def test_validate_entire_batch_before_start(self):
        with patch.object(runner, "stage") as stage:
            for inputs in ([], [""] * 21, ["1", "я" * 32768]):
                self.assertEqual(self.launch(inputs=inputs), "invalid suite")
            self.assertEqual(self.launch(runtime="python2"), "invalid suite")
            self.assertEqual(self.launch(language="C++"), "invalid suite")
            self.assertEqual(
                self.launch(runtime="pypy3", pypy="/missing"), "missing runtime"
            )
            stage.assert_not_called()

    def test_output_budget_and_invalid_encoding(self):
        with patch.object(runner, "stage", return_value=("exit 0", b"\xff", b"")):
            self.assertEqual(self.launch(), "finished")
            self.assertEqual(self.events[1]["status"], "invalid UTF-8")
        with patch.object(
            runner, "stage", return_value=("exit 0", bytes(65536), bytes(65536))
        ) as stage:
            self.assertEqual(self.launch(inputs=[""] * 20), "suite output limit")
            self.assertEqual(stage.call_count, 9)
            self.assertEqual(self.events[-1]["output"], "")

    def test_timeout_and_isolation_failure_abort(self):
        with (
            patch.object(runner.time, "monotonic", side_effect=[0, 61]),
            patch.object(runner, "stage") as stage,
        ):
            self.assertEqual(self.launch(), "suite timeout")
            stage.assert_not_called()
        with patch.object(
            runner, "stage", return_value=("sandbox unavailable", b"", b"")
        ) as stage:
            self.assertEqual(self.launch(), "sandbox unavailable")
            self.assertEqual(stage.call_count, 1)
        with patch.object(runner, "stage", side_effect=runner.CleanupError) as stage:
            with self.assertRaises(runner.CleanupError):
                self.launch()
            self.assertEqual(stage.call_count, 1)

    def test_compile_once_and_separate_diagnostics(self):
        opts = {"language": "Kotlin", "runtime": None, "target": "17"}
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
                side_effect=[
                    ("exit 0", b"jar", b"warning"),
                    ("exit 1", b"", b"error"),
                    ("exit 0", b"2", b""),
                    ("exit 1", b"", b"compile error"),
                    ("cancelled", b"", b""),
                ],
            ) as stage,
        ):
            self.assertEqual(self.launch(**opts), "finished")
            build, first, second = stage.call_args_list
            self.assertEqual(build.args[0], "Main.kt")
            self.assertEqual(first.args[2:4], (b"jar", b"1"))
            self.assertEqual(second.args[2:4], (b"jar", b"2"))
            self.assertEqual(self.events[1]["output"], "")
            self.assertEqual(self.events[1]["error"], "warning")
            self.assertEqual(self.events[3]["error"], "error")
            self.assertEqual(self.launch(**opts), "compile failed")
            self.assertEqual(self.launch(**opts), "cancelled")
            self.assertEqual(stage.call_count, 5)

    @unittest.skipUnless(os.getenv("FORCES_TEST_RUNNER") == "1", "needs host sandbox")
    def test_fresh_environment_per_input(self):
        source = """from pathlib import Path
assert not Path('marker').exists()
Path('marker').touch()
print(input())"""
        self.assertEqual(self.launch(source=source), "finished")
        values = [e for e in self.events if e["kind"] == "result"]
        self.assertEqual([e["output"] for e in values], ["1\n", "2\n"])
        self.assertTrue(all(e["ms"] > 0 for e in values))
