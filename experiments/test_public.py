from concurrent.futures import ThreadPoolExecutor
from unittest import TestCase
from unittest.mock import Mock

from public import Client, Unavailable, poll, state


def response(body, code=200, retry=""):
    return code, b"application/json", retry, body


EMPTY = response(b'{"status":"OK","result":[]}')


class PublicTests(TestCase):
    def setUp(self):
        self.now = 0
        self.starts = []

        def transport(path):
            self.starts.append(self.now)
            return self.reply

        def sleep(delay):
            self.now += delay

        self.reply = EMPTY
        self.api = Client(transport, lambda: self.now, sleep)

    def test_shared_spacing(self):
        with ThreadPoolExecutor(4) as pool:
            list(pool.map(self.api.history, ["one", "two", "three", "four"]))
        self.api.contests()
        for i, t in enumerate(self.starts):
            self.assertAlmostEqual(t, 2.2 * i)
        self.assertEqual(len(self.starts), 5)

    def test_throttle(self):
        for failure, delay in [
            (response(b"", 429, "42"), 42),
            (response(b'{"status":"FAILED","comment":"Call limit exceeded"}', 400), 30)
        ]:
            self.reply = failure
            with self.assertRaisesRegex(Unavailable, "throttled"):
                self.api.history("fixture")
            self.reply = EMPTY
            self.api.contests()
            self.assertEqual(self.starts[-1] - self.starts[-2], delay)

    def test_failures(self):
        for self.reply in [(403, b"text/html", "", b"challenge"),
                           response(b'{"status":"FAILED","comment":"private"}'),
                           response(b'{"status":"OK","result":[{}]}'),
                           response(b'{"status":"OK"}'), response(b"{")]:
            with self.assertRaises(Unavailable) as error:
                self.api.contests()
            self.assertNotIn("private", str(error.exception))

    def test_poll_exact_id_and_rejudge(self):
        api = Mock()
        ok = dict(id=7, verdict="OK", testset="TESTS")
        api.history.side_effect = [[dict(ok, id=8)], [dict(id=7)], [dict(id=7, verdict="TESTING")],
                                   [ok], [dict(ok, verdict="WRONG_ANSWER")]]
        pauses = []
        self.assertEqual([s for s, _ in poll(api, "fixture", 7, pauses.append)],
                         ["unavailable", "pending", "pending", "accepted"])
        self.assertEqual(pauses, [5, 10, 20])
        self.assertEqual(next(poll(api, "fixture", 7))[0], "rejected")

    def test_unavailable(self):
        api = Mock()
        api.history.side_effect = Unavailable()
        self.assertEqual(list(poll(api, "fixture", 1)), [("unavailable", None)])
        self.assertEqual(state(dict(verdict="OK", testset="PRETESTS")), "provisional")
        self.assertEqual(state(dict(verdict="FUTURE")), "unavailable")
        self.assertEqual(state(dict(verdict="PARTIAL")), "partial")
