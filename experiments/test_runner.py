import os
import unittest
from runner import CAP, run


@unittest.skipUnless(os.getenv("FORCES_TEST_RUNNER") == "1", "requires user systemd and bwrap")
class RunnerTests(unittest.TestCase):
    def test_io(self):
        result = run("import sys; print(input()); print('error', file=sys.stderr)", b"hi\n")
        self.assertEqual((result.exit_code, result.stdout, result.stderr), (0, b"hi\n", b"error\n"), result)

    def test_isolation(self):
        result = run("""
import os, socket
assert not os.path.exists('/home') and not os.path.exists('/run/user')
assert 'DBUS_SESSION_BUS_ADDRESS' not in os.environ
assert 'NoNewPrivs:\\t1' in open('/proc/self/status').read()
assert 'Seccomp:\\t2' in open('/proc/self/status').read()
assert socket.if_nameindex() == [(1, 'lo')]
try:
    socket.socket().connect(('127.0.0.1', 12345))
except PermissionError:
    print('denied')
""")
        self.assertEqual(result.stdout, b"denied\n", result)

    def test_timeout(self):
        result = run("import time,os; os.fork(); print('started', flush=True); time.sleep(20); print('survived')",
                     timeout=1)
        self.assertIn(b"started", result.stdout, result)
        self.assertEqual(result.status, "timeout")
        # systemd-run can return zero after an explicit stop.
        self.assertNotIn(b"survived", result.stdout)

    def test_output(self):
        result = run("print('x'*200000)")
        self.assertEqual((result.status, len(result.stdout)), ("output limit", CAP))
