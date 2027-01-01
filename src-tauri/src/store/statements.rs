use super::Store;
use crate::{
    Database,
    clipboard::{MAX_BYTES, official_url},
    domain::{Error, Result, handle},
    worker,
};
use rusqlite::params;
use serde::{Deserialize, Serialize};
use tauri::State;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProblemKey {
    scope: String,
    contest_id: u64,
    index: String,
}

impl ProblemKey {
    fn url(&self) -> Result<String> {
        if self.scope != "@guest" {
            handle(&self.scope)?;
        }
        official_url(self.contest_id, &self.index)
    }
}

#[derive(Serialize)]
pub struct Version {
    language: String,
    markdown: String,
    original: String,
    html: Option<String>,
}

impl Store {
    fn statements(&self, key: &ProblemKey) -> Result<Vec<Version>> {
        key.url()?;
        let mut query = self.0.prepare(
            "SELECT language, markdown, original, html FROM clipboard_statements
             WHERE scope=? AND contest_id=? AND problem_index=? ORDER BY modified_at DESC, language")?;
        Ok(query
            .query_map(params![key.scope, key.contest_id, key.index], |r| {
                Ok(Version {
                    language: r.get(0)?,
                    markdown: r.get(1)?,
                    original: r.get(2)?,
                    html: r.get(3)?,
                })
            })?
            .collect::<rusqlite::Result<_>>()?)
    }

    fn save_statement(
        &self,
        key: &ProblemKey,
        language: &str,
        markdown: &str,
        original: Option<&str>,
        html: Option<&str>,
    ) -> Result<()> {
        let url = key.url()?;
        if !matches!(language, "unknown" | "en" | "ru")
            || markdown.trim().is_empty()
            || markdown.len() > MAX_BYTES * 2
        {
            return Err(Error::InvalidResponse);
        }
        let now = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map_err(|_| Error::Storage)?
            .as_millis() as i64;
        if let Some(text) = original {
            if text.len() > MAX_BYTES * 2 || html.is_some_and(|h| h.len() > MAX_BYTES * 4) {
                return Err(Error::InvalidResponse);
            }
            self.0.execute(
                "INSERT INTO clipboard_statements
                 (scope, contest_id, problem_index, language, original, markdown, url, imported_at, modified_at, html)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?8, ?9)
                 ON CONFLICT(scope, contest_id, problem_index, language) DO UPDATE SET
                 html=excluded.html,original=excluded.original, markdown=excluded.markdown, url=excluded.url,
                 imported_at=excluded.imported_at, modified_at=excluded.modified_at",
                params![key.scope, key.contest_id, key.index, language, text, markdown, url, now,html],
            )?;
        } else {
            let changed = self.0.execute(
                "UPDATE clipboard_statements SET markdown=?, modified_at=?
                 WHERE scope=? AND contest_id=? AND problem_index=? AND language=?",
                params![
                    markdown,
                    now,
                    key.scope,
                    key.contest_id,
                    key.index,
                    language
                ],
            )?;
            if changed != 1 {
                return Err(Error::Storage);
            }
        }
        Ok(())
    }

    fn delete_statement(&self, key: &ProblemKey, language: &str) -> Result<()> {
        key.url()?;
        self.0.execute("DELETE FROM clipboard_statements WHERE scope=? AND contest_id=? AND problem_index=? AND language=?",
            params![key.scope,key.contest_id,key.index,language])?;
        Ok(())
    }
}

#[tauri::command]
pub async fn list_clipboard_statements(
    db: State<'_, Database>,
    key: ProblemKey,
) -> Result<Vec<Version>> {
    worker(db, move |s| s.statements(&key)).await
}

#[tauri::command]
pub async fn save_clipboard_statement(
    db: State<'_, Database>,
    key: ProblemKey,
    language: String,
    markdown: String,
    original: Option<String>,
    html: Option<String>,
) -> Result<()> {
    worker(db, move |s| {
        s.save_statement(
            &key,
            &language,
            &markdown,
            original.as_deref(),
            html.as_deref(),
        )
    })
    .await
}

#[tauri::command]
pub async fn delete_clipboard_statement(
    db: State<'_, Database>,
    key: ProblemKey,
    language: String,
) -> Result<()> {
    worker(db, move |s| s.delete_statement(&key, &language)).await
}

#[cfg(test)]
mod tests {
    use super::*;
    use rusqlite::Connection;

    #[test]
    fn migrates_reopens_and_keeps_each_clipboard_version_separate() {
        let file =
            std::env::temp_dir().join(format!("forces-statements-{}.sqlite", std::process::id()));
        let mut key = ProblemKey {
            scope: "@guest".into(),
            contest_id: 22,
            index: "A1".into(),
        };
        let db = Connection::open(&file).unwrap();
        db.execute_batch(include_str!("../../migrations/001.sql"))
            .unwrap();
        db.execute_batch(include_str!("../../migrations/002.sql"))
            .unwrap();
        let mut store = Store::init(db).unwrap();
        store
            .save_statement(
                &key,
                "en",
                "# Example",
                Some("Example"),
                Some("<p>Example</p>"),
            )
            .unwrap();
        store
            .save_statement(&key, "ru", "# Пример", Some("Пример"), None)
            .unwrap();
        let imported: i64 = store
            .0
            .query_row(
                "SELECT imported_at FROM clipboard_statements WHERE language='en'",
                [],
                |r| r.get(0),
            )
            .unwrap();
        store
            .save_statement(&key, "en", "# Edited", None, None)
            .unwrap();
        store.clear_catalog().unwrap();
        drop(store);
        let store = Store::init(Connection::open(&file).unwrap()).unwrap();
        let saved = store.statements(&key).unwrap();
        assert_eq!(saved.len(), 2);
        assert!(saved.iter().any(|v| v.language == "en"
            && v.markdown == "# Edited"
            && v.original == "Example"
            && v.html.as_deref() == Some("<p>Example</p>")));
        let (original,url,first,last):(String,String,i64,i64)=store.0.query_row(
            "SELECT original,url,imported_at,modified_at FROM clipboard_statements WHERE language='en'", [], |r| Ok((r.get(0)?,r.get(1)?,r.get(2)?,r.get(3)?))).unwrap();
        assert_eq!(original, "Example");
        assert_eq!(url, "https://codeforces.com/problemset/problem/22/A1");
        assert_eq!(first, imported);
        assert!(last >= first);
        key.scope = "sample-profile".into();
        assert!(store.statements(&key).unwrap().is_empty());
        key.scope = "@guest".into();
        key.index = "a1".into();
        assert!(store.statements(&key).unwrap().is_empty());
        key.index = "A1".into();
        store.delete_statement(&key, "ru").unwrap();
        assert_eq!(store.statements(&key).unwrap().len(), 1);
        assert!(
            store
                .save_statement(&key, "other", "test", Some("test"), None)
                .is_err()
        );
        drop(store);
        std::fs::remove_file(file).unwrap();
    }
}
