CREATE TABLE clipboard_statements (
  scope TEXT NOT NULL,
  contest_id INTEGER NOT NULL,
  problem_index TEXT NOT NULL,
  language TEXT NOT NULL CHECK(language IN ('en','ru','unknown')),
  original TEXT NOT NULL,
  markdown TEXT NOT NULL,
  url TEXT NOT NULL,
  imported_at INTEGER NOT NULL,
  modified_at INTEGER NOT NULL,
  PRIMARY KEY(scope, contest_id, problem_index, language)
);
PRAGMA user_version=3;
