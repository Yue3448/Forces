CREATE TABLE settings (
  singleton INTEGER PRIMARY KEY CHECK(singleton=1),
  active TEXT,
  catalog_at INTEGER,
  next_request_ms INTEGER NOT NULL DEFAULT 0
);
INSERT INTO settings(singleton) VALUES(1);
CREATE TABLE profiles (
  handle TEXT COLLATE NOCASE PRIMARY KEY,
  profile TEXT NOT NULL,
  fetched INTEGER NOT NULL,
  history_at INTEGER
);
CREATE TABLE problems (position INTEGER PRIMARY KEY, problem TEXT NOT NULL);
CREATE TABLE submissions (
  handle TEXT COLLATE NOCASE REFERENCES profiles(handle),
  id INTEGER NOT NULL,
  submission TEXT NOT NULL,
  observed INTEGER NOT NULL,
  PRIMARY KEY(handle,id)
);
PRAGMA user_version=1;
