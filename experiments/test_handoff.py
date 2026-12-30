import sqlite3
from pathlib import Path
import tempfile
from unittest import TestCase

from handoff import Ledger, Session, problem_link


class HandoffTests(TestCase):
    def setUp(self):
        self.now = 0
        self.session = Session(lambda: self.now)
        self.context = self.session.confirm("fixture", user_confirmed=True)

    def test_expiry_switch_logout(self):
        with self.assertRaises(PermissionError):
            self.session.confirm("other")
        self.session.require(self.context)
        self.now = 300
        with self.assertRaises(PermissionError):
            self.session.require(self.context)
        renewed = self.session.confirm("fixture", user_confirmed=True)
        other = self.session.confirm("other", user_confirmed=True)
        with self.assertRaises(PermissionError):
            self.session.require(renewed)
        self.session.disconnect()
        with self.assertRaises(PermissionError):
            self.session.require(other)

    def test_unresolved_restart_and_id(self):
        with tempfile.TemporaryDirectory() as work:
            path = Path(work) / "attempts.db"
            ledger = Ledger(path)
            args = (self.session, self.context, 123, "B2", "Python", "# canary\n")
            with self.assertRaises(ValueError):
                ledger.prepare(*args)
            attempt, link = ledger.prepare(*args, practice_confirmed=True)
            self.assertTrue(link.endswith("/123/B2"))
            ledger.db.close()
            self.assertNotIn(b"canary", path.read_bytes())
            self.assertNotIn(self.context.generation.encode(), path.read_bytes())
            ledger = Ledger(path)
            self.addCleanup(ledger.db.close)
            with self.assertRaises(sqlite3.IntegrityError):
                ledger.prepare(*args, practice_confirmed=True)
            row = dict(id=11, contestId=123, problem=dict(index="B2"),
                       programmingLanguage="Python", author=dict(participantType="PRACTICE",
                       members=[dict(handle="other"), dict(handle="Fixture")]))
            for wrong in [dict(contestId=124), dict(problem=dict(index="B")),
                          dict(author=dict(row["author"], participantType="VIRTUAL")),
                          dict(author=dict(row["author"], members=[])),
                          dict(programmingLanguage="PyPy")]:
                self.assertFalse(ledger.link(attempt, [row | wrong], user_selected_id=11))
            page = [dict(row, id=12), row]
            self.assertFalse(ledger.link(attempt, page, user_selected_id=13))
            self.assertIsNone(ledger.db.execute("SELECT receipt FROM attempts").fetchone()[0])
            self.assertTrue(ledger.link(attempt, page, user_selected_id=11))
            self.assertFalse(ledger.link(attempt, page, user_selected_id=12))
            self.assertEqual(ledger.db.execute("SELECT receipt FROM attempts").fetchone()[0], 11)

    def test_target(self):
        with self.assertRaises(ValueError):
            problem_link(1, "../enter")
