ALTER TABLE profiles ADD COLUMN history_complete INTEGER NOT NULL DEFAULT 0;
PRAGMA user_version=2;
