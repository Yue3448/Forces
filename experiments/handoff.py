"""User-confirmed local rehearsal. There is deliberately no sending transport."""
from dataclasses import dataclass
from hashlib import sha256
import re
import sqlite3
import time
import uuid


@dataclass(frozen=True)
class Context:
    generation: str
    displayed_handle: str
    expires: float


class Session:
    def __init__(self, clock=time.monotonic):
        self.clock = clock
        self.current = None

    def confirm(self, displayed_handle, *, user_confirmed=False):
        if not user_confirmed or not displayed_handle.strip():
            raise PermissionError("check the displayed website identity")
        # A local freshness limit cannot establish website authentication.
        self.current = Context(uuid.uuid4().hex, displayed_handle, self.clock() + 300)
        return self.current

    def disconnect(self):
        self.current = None

    def require(self, context):
        if not context or context != self.current or self.clock() >= context.expires:
            raise PermissionError("interactive confirmation required")


def problem_link(contest, index):
    if type(contest) is not int or contest <= 0 or not re.fullmatch("[A-Z][0-9]*", index):
        raise ValueError("unsupported public target")
    return f"https://codeforces.com/problemset/problem/{contest}/{index}"


class Ledger:
    def __init__(self, database):
        self.db = sqlite3.connect(database)
        self.db.execute("""CREATE TABLE IF NOT EXISTS attempts (
            id TEXT PRIMARY KEY, handle TEXT, contest INTEGER, idx TEXT,
            language TEXT, digest TEXT, receipt INTEGER UNIQUE,
            UNIQUE(handle, contest, idx, digest))""")

    def prepare(self, session, context, contest, index, language, source, *,
                practice_confirmed=False):
        session.require(context)
        url = problem_link(contest, index)
        if not practice_confirmed or not language.strip() or not source.strip():
            raise ValueError("confirm practice, source and language")
        revision = sha256(source.encode("utf-8")).hexdigest()
        attempt = uuid.uuid4().hex
        with self.db:
            self.db.execute("INSERT INTO attempts VALUES (?,?,?,?,?,?,NULL)",
                            (attempt, context.displayed_handle.casefold(), contest,
                             index, language, revision))
        return attempt, url

    def link(self, attempt, page, *, user_selected_id):
        # Match only an explicitly selected public practice receipt.
        candidates = [r for r in page if r["id"] == user_selected_id]
        if len(candidates) != 1:
            return False
        row = candidates[0]
        party = row["author"]
        if party.get("participantType") != "PRACTICE":
            return False
        with self.db:
            for member in party["members"]:
                updated = self.db.execute("""
                    UPDATE attempts SET receipt=? WHERE id=? AND receipt IS NULL
                    AND handle=? AND contest=? AND idx=? AND language=?""",
                    (row["id"], attempt, member["handle"].casefold(),
                     row["contestId"], row["problem"]["index"], row["programmingLanguage"]))
                if updated.rowcount:
                    return True
        return False
