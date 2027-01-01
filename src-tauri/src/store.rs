use crate::domain::{Error, Problem, Profile, Result, Submission};
use rusqlite::{Connection, OptionalExtension, params};
use serde::Serialize;

#[derive(Serialize)]
pub struct Snapshot {
    profile: Option<Profile>,
    profile_at: Option<i64>,
    history_at: Option<i64>,
    history_complete: bool,
    catalog_at: Option<i64>,
    total: i64,
    problems: Vec<Problem>,
    submissions: Vec<Observation>,
}
#[derive(Serialize)]
struct Observation {
    submission: Submission,
    observed: i64,
}

pub struct Store(Connection);
pub mod statements;

fn encode(value: &impl Serialize) -> Result<String> {
    serde_json::to_string(value).map_err(|_| Error::Storage)
}
fn parse<T: serde::de::DeserializeOwned>(data: String) -> Result<T> {
    serde_json::from_str(&data).map_err(|_| Error::Storage)
}

impl Store {
    pub fn init(mut db: Connection) -> Result<Self> {
        db.busy_timeout(std::time::Duration::from_secs(1))?;
        db.execute_batch("PRAGMA locking_mode=EXCLUSIVE; PRAGMA foreign_keys=ON;")?;
        let tx = db.transaction_with_behavior(rusqlite::TransactionBehavior::Exclusive)?;
        let version: i64 = tx.query_row("PRAGMA user_version", [], |r| r.get(0))?;
        let migrations = [
            include_str!("../migrations/001.sql"),
            include_str!("../migrations/002.sql"),
            include_str!("../migrations/003.sql"),
            include_str!("../migrations/004.sql"),
        ];
        for migration in migrations.get(version as usize..).ok_or(Error::Storage)? {
            tx.execute_batch(migration)?;
        }
        tx.commit()?;
        Ok(Self(db))
    }

    pub fn next_request(&self) -> Result<i64> {
        Ok(self
            .0
            .query_row("SELECT next_request_ms FROM settings", [], |r| r.get(0))?)
    }
    pub fn defer(&self, until: i64) -> Result<()> {
        self.0.execute(
            "UPDATE settings SET next_request_ms=max(next_request_ms,?1)",
            [until],
        )?;
        Ok(())
    }

    pub fn clear_catalog(&mut self) -> Result<()> {
        let tx = self.0.transaction()?;
        tx.execute("DELETE FROM problems", [])?;
        tx.execute("UPDATE settings SET catalog_at=NULL", [])?;
        tx.commit()?;
        Ok(())
    }

    pub fn snapshot(&self) -> Result<Snapshot> {
        let (data, profile_at, history_at, history_complete, catalog_at, total): (Option<String>, _, _, _, _, _) =
            self.0.query_row(
                "SELECT profile,fetched,history_at,coalesce(history_complete,0),catalog_at,(SELECT count(*) FROM problems)
             FROM settings LEFT JOIN profiles ON handle=active",
                [],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?,r.get(5)?)),
            )?;
        let mut query = self
            .0
            .prepare("SELECT problem FROM problems ORDER BY position")?;
        let problems = query
            .query_map([], |r| r.get(0))?
            .map(|r| parse(r?))
            .collect::<Result<_>>()?;
        let mut history = self.0.prepare(
            "SELECT submission,observed FROM submissions
            WHERE handle=(SELECT active FROM settings) ORDER BY id DESC",
        )?;
        let submissions = history
            .query_map([], |r| Ok((r.get(0)?, r.get(1)?)))?
            .map(|row| {
                let (data, observed) = row?;
                Ok(Observation {
                    submission: parse(data)?,
                    observed,
                })
            })
            .collect::<Result<_>>()?;
        Ok(Snapshot {
            profile: data.map(parse).transpose()?,
            profile_at,
            history_at,
            history_complete,
            catalog_at,
            total,
            problems,
            submissions,
        })
    }

    pub fn profile(&mut self, p: &Profile, now: i64) -> Result<()> {
        let tx = self.0.transaction()?;
        tx.execute(
            "INSERT INTO profiles(handle,profile,fetched) VALUES(?,?,?)
            ON CONFLICT(handle) DO UPDATE SET profile=excluded.profile, fetched=excluded.fetched",
            params![p.handle, encode(p)?, now],
        )?;
        tx.execute("UPDATE settings SET active=?", [&p.handle])?;
        tx.commit()?;
        Ok(())
    }
    pub fn active_history(&self) -> Result<Option<(String, Option<i64>)>> {
        Ok(self
            .0
            .query_row(
                "SELECT active, (SELECT max(id) FROM submissions WHERE handle=active)
             FROM settings WHERE active IS NOT NULL",
                [],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .optional()?)
    }

    pub fn history(&mut self, handle: &str, rows: &[Submission], now: i64) -> Result<()> {
        self.merge_history(handle, rows, now, true)
    }

    pub fn merge_history(
        &mut self,
        handle: &str,
        rows: &[Submission],
        now: i64,
        full: bool,
    ) -> Result<()> {
        let tx = self.0.transaction()?;
        for s in rows {
            tx.execute(
                "INSERT INTO submissions VALUES(?,?,?,?) ON CONFLICT(handle,id)
                DO UPDATE SET submission=excluded.submission,observed=excluded.observed",
                params![handle, s.id, encode(s)?, now],
            )?;
        }
        if full {
            tx.execute(
                "UPDATE profiles SET history_at=?, history_complete=1 WHERE handle=?",
                params![now, handle],
            )?;
        }
        tx.commit()?;
        Ok(())
    }
    pub fn catalog(&mut self, rows: &[Problem], now: i64) -> Result<()> {
        let tx = self.0.transaction()?;
        tx.execute("DELETE FROM problems", [])?;
        {
            let mut insert = tx.prepare("INSERT INTO problems(problem) VALUES(?)")?;
            for row in rows {
                insert.execute([encode(row)?])?;
            }
        }
        tx.execute("UPDATE settings SET catalog_at=?", [now])?;
        tx.commit()?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    #[ignore = "explicit public network check with FORCES_TEST_HANDLE"]
    fn public_reads() {
        use crate::sync::{Refresh, refresh};
        let mut db = Store::init(Connection::open_in_memory().unwrap()).unwrap();
        refresh(
            &mut db,
            Refresh::Account(std::env::var("FORCES_TEST_HANDLE").unwrap()),
        )
        .unwrap();
        refresh(&mut db, Refresh::Catalog).unwrap();
        let data = db.snapshot().unwrap();
        assert!(data.profile.is_some() && data.total > 0 && data.history_at.is_some());
        println!(
            "{} problems, {} recent submissions",
            data.total,
            data.submissions.len()
        );
    }
}

#[cfg(test)]
mod persistence {
    use super::*;
    #[test]
    fn catalog_snapshot_includes_all_pages_and_legacy_rows() {
        let mut store = Store::init(Connection::open_in_memory().unwrap()).unwrap();
        let mut rows: Vec<Problem> = (0..50)
            .map(|_| parse(r#"{"index":"A","name":"Legacy"}"#.into()).unwrap())
            .collect();
        rows.push(parse(r#"{"index":"B","name":"New","tags":["graphs"]}"#.into()).unwrap());
        store.catalog(&rows, 1).unwrap();
        let snapshot = store.snapshot().unwrap();
        assert_eq!(snapshot.problems.len(), 51);
        store.defer(100).unwrap();
        store.clear_catalog().unwrap();
        assert_eq!(store.snapshot().unwrap().total, 0);
        assert_eq!(store.next_request().unwrap(), 100);
        assert!(encode(&snapshot.problems[50]).unwrap().contains("graphs"));
    }

    #[test]
    fn upgrade_keeps_partial_history_until_complete_refresh() {
        let db = Connection::open_in_memory().unwrap();
        db.execute_batch(include_str!("../migrations/001.sql"))
            .unwrap();
        db.execute_batch(
            r#"INSERT INTO profiles VALUES('Example','{"handle":"Example"}',1,2);
            UPDATE settings SET active='Example';"#,
        )
        .unwrap();
        let mut store = Store::init(db).unwrap();
        let old = store.snapshot().unwrap();
        assert_eq!(old.history_at, Some(2));
        assert!(!old.history_complete);
        let rows: Vec<Submission> = (1..=101)
            .map(|id| {
                serde_json::from_value(serde_json::json!({
            "id":id,"creationTimeSeconds":id,"testset":"TESTS","programmingLanguage":"Example",
            "problem":{"name":"Sample","index":"B"}
        })).unwrap()
            })
            .collect();
        store.history("Example", &rows, 3).unwrap();
        store.history("Example", &rows, 4).unwrap();
        let all = store.snapshot().unwrap();
        assert!(all.history_complete);
        assert_eq!(all.history_at, Some(4));
        assert_eq!(all.submissions.len(), 101);
        assert_eq!(all.submissions[100].submission.id, 1);
        assert_eq!(
            store.active_history().unwrap(),
            Some(("Example".into(), Some(101)))
        );
        store
            .merge_history("Example", &rows[81..], 5, false)
            .unwrap();
        let latest = store.snapshot().unwrap();
        assert_eq!(latest.submissions.len(), 101);
        assert_eq!(latest.history_at, Some(4));
        assert!(latest.history_complete);
        assert_eq!(latest.submissions[19].observed, 5);
        assert_eq!(latest.submissions[20].observed, 4);
    }

    #[test]
    fn rejects_newer_databases() {
        let db = Connection::open_in_memory().unwrap();
        db.execute_batch("PRAGMA user_version=9").unwrap();
        assert!(matches!(Store::init(db), Err(Error::Storage)));
    }

    #[test]
    fn restart_rejudge_and_switch() {
        let dir = std::env::temp_dir().join(format!("forces-test-{}", std::process::id()));
        std::fs::create_dir(&dir).unwrap();
        let path = dir.join("test.sqlite");
        let open = || Store::init(Connection::open(&path).unwrap()).unwrap();
        let mut store = open();
        let original: Profile = parse(r#"{"handle":"Example"}"#.into()).unwrap();
        let other: Profile = parse(r#"{"handle":"Other"}"#.into()).unwrap();
        store.profile(&original, 1).unwrap();
        let problem = r#"{"index":"A2","name":"Example"}"#;
        store.catalog(&[parse(problem.into()).unwrap()], 2).unwrap();
        let data = serde_json::json!({"id":17,"problem":serde_json::from_str::<serde_json::Value>(problem).unwrap(),
          "creationTimeSeconds":10,"programmingLanguage":"Python","testset":"TESTS","verdict":"TESTING"});
        for (t, v) in [(3, "TESTING"), (4, "OK")] {
            let row = parse(data.to_string().replace("TESTING", v)).unwrap();
            store.history("Example", &[row], t).unwrap();
        }
        store.history("Example", &[], 5).unwrap();
        store.defer(1234).unwrap();
        drop(store);
        let mut store = open();
        let saved = store.snapshot().unwrap();
        assert_eq!(saved.profile.unwrap().handle, "Example");
        assert_eq!(saved.total, 1);
        assert_eq!(saved.history_at, Some(5));
        assert_eq!(saved.submissions.len(), 1);
        assert_eq!(saved.submissions[0].observed, 4);
        assert!(encode(&saved.submissions[0]).unwrap().contains("\"OK\""));
        assert_eq!(store.next_request().unwrap(), 1234);
        store.profile(&other, 6).unwrap();
        assert_eq!(
            store.active_history().unwrap(),
            Some(("Other".into(), None))
        );
        assert!(store.snapshot().unwrap().submissions.is_empty());
        drop(store);
        std::fs::remove_file(path).unwrap();
        std::fs::remove_dir(dir).unwrap();
    }
}
