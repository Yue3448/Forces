"""One anonymous client per experiment process. No website session."""
import argparse
import json
import subprocess
import threading
import time
from email.utils import parsedate_to_datetime
from urllib.parse import urlencode


class Unavailable(Exception):
    pass


def fetch(path):
    # Disable curlrc, redirects and retries. Keep response diagnostics out of logs.
    result = subprocess.run(
        ["/usr/bin/curl", "-q", "-s", "--max-time", "25", "--max-filesize",
         "33554432", "-w", "\\n%{http_code}\\n%{content_type}\\n%header{retry-after}",
         "https://codeforces.com/api/" + path], capture_output=True)
    if result.returncode:
        raise Unavailable(f"transport {result.returncode}")
    body, code, mime, retry = result.stdout.rsplit(b"\n", 3)
    return int(code), mime.split(b";")[0].strip().lower(), retry.decode("ascii", "ignore"), body


def cooldown(value):
    try:
        if value.isdecimal():
            return max(30, int(value))
        return max(30, parsedate_to_datetime(value).timestamp() - time.time())
    except (ValueError, TypeError, OverflowError):
        return 30


class Client:
    def __init__(self, transport=fetch, clock=time.monotonic, sleep=time.sleep):
        self.transport, self.clock, self.sleep = transport, clock, sleep
        self.lock = threading.Lock()
        self.ready = 0

    def _read(self, method, **params):
        path = method + ("?" + urlencode(params) if params else "")
        with self.lock:
            delay = self.ready - self.clock()
            if delay > 0:
                self.sleep(delay)
            self.ready = self.clock() + 2.2
            code, mime, retry, body = self.transport(path)
            if code == 429 or (code == 503 and retry):
                self.ready = self.clock() + cooldown(retry)
                raise Unavailable("throttled")
            if mime != b"application/json":
                raise Unavailable(f"HTTP {code}, unexpected content")
            try:
                data = json.loads(body)
            except (ValueError, RecursionError):
                raise Unavailable("invalid JSON") from None
            if isinstance(data, dict) and data.get("status") == "FAILED":
                if "call limit exceeded" in str(data.get("comment")).lower():
                    self.ready = self.clock() + cooldown(retry)
                    raise Unavailable("throttled")
                raise Unavailable("API failure")
            if code != 200 or not isinstance(data, dict) or data.get("status") != "OK":
                raise Unavailable(f"HTTP {code}, invalid response")
            return data.get("result")

    def contests(self):
        return rows(self._read("contest.list"), "id", "name", "phase")

    def problems(self, tag):
        data = self._read("problemset.problems", tags=tag)
        if not isinstance(data, dict):
            raise Unavailable("invalid catalog")
        return (rows(data.get("problems"), "index", "name", "tags"),
                rows(data.get("problemStatistics"), "index", "solvedCount"))

    def profile(self, handle):
        users = rows(self._read("user.info", handles=handle), "handle")
        if len(users) != 1:
            raise Unavailable("expected one profile")
        return users[0]

    def history(self, handle):
        return rows(self._read("user.status", handle=handle, count=20, **{"from": 1}),
                    "id", "problem", "author", "programmingLanguage")


FIELDS = {"id": int, "name": str, "phase": str, "index": str, "tags": list,
          "solvedCount": int, "handle": str, "problem": dict, "author": dict,
          "programmingLanguage": str}


def rows(value, *keys):
    if not isinstance(value, list) or any(
            not isinstance(row, dict) or any(type(row.get(k)) is not FIELDS[k] for k in keys) for row in value):
        raise Unavailable("invalid rows")
    return value


REJECTED = set("""WRONG_ANSWER RUNTIME_ERROR COMPILATION_ERROR TIME_LIMIT_EXCEEDED
MEMORY_LIMIT_EXCEEDED IDLENESS_LIMIT_EXCEEDED REJECTED CHALLENGED SECURITY_VIOLATED""".split())


def state(row):
    if row is None:
        return "unavailable"
    verdict = row.get("verdict")
    if verdict in (None, "TESTING", "SUBMITTED"):
        return "pending"
    if not isinstance(verdict, str):
        return "unavailable"
    if verdict == "OK":
        return "accepted" if row.get("testset") == "TESTS" else "provisional"
    if verdict == "PARTIAL":
        return "partial"
    return "rejected" if verdict in REJECTED else "unavailable"


def poll(client, handle, submission_id, sleep=time.sleep):
    """Emit observations. A page miss never replaces an earlier verdict."""
    for pause in (0, 5, 10, 20, 30):
        if pause:
            sleep(pause)
        try:
            page = client.history(handle)
        except Unavailable:
            yield "unavailable", None
            return
        row = next((r for r in page if r["id"] == submission_id), None)
        yield state(row), row
        if row and state(row) != "pending":
            return


def probe(handle):
    api = Client()
    print("contests", len(api.contests()))
    print("problems and statistics", *map(len, api.problems("implementation")))
    profile = api.profile(handle)
    print("profile resolved", bool(profile["handle"]))
    history = api.history(profile["handle"])
    print("history", len(history), sorted({state(r) for r in history}))
    if history:
        for label, row in poll(api, profile["handle"], history[0]["id"]):
            print("repeat ID read", label, row and row.get("testset"))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("handle")
    try:
        probe(parser.parse_args().handle)
    except Unavailable as error:
        raise SystemExit(str(error))
