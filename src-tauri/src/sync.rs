use crate::{
    api::Api,
    domain::{Error, Result, Submission, handle},
    store::Store,
};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

fn now() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as i64
}

fn read<T>(store: &Store, mut fetch: impl FnMut(&mut Api) -> Result<T>) -> Result<T> {
    let start = Instant::now();
    let mut attempts = 0;
    loop {
        let mut api = Api::default();
        let result = attempt(store, &mut api, &mut fetch);
        if api.method.is_empty() {
            return result; // Local cooldown or storage failure before dispatch.
        }
        attempts += 1;
        if attempts == 1
            && matches!(
                result,
                Err(Error::Timeout | Error::Dns | Error::Interrupted)
            )
        {
            std::thread::sleep(Duration::from_secs(5));
            continue;
        }
        return result.map_err(|cause| Error::Sync {
            method: api.method,
            status: api.status,
            attempts,
            elapsed_ms: start.elapsed().as_millis() as u64,
            proxy_env: ["HTTPS_PROXY", "https_proxy", "ALL_PROXY", "all_proxy"]
                .iter()
                .any(|key| std::env::var_os(key).is_some()),
            cause: Box::new(cause),
        });
    }
}

fn attempt<T>(
    store: &Store,
    api: &mut Api,
    fetch: impl FnOnce(&mut Api) -> Result<T>,
) -> Result<T> {
    let delay = store.next_request()? - now();
    if delay > 2200 {
        return Err(Error::Throttled);
    }
    if delay > 0 {
        std::thread::sleep(Duration::from_millis(delay as u64))
    }
    store.defer(now() + 2200)?;
    let result = fetch(api);
    // Space even from completion, including across normal restarts.
    let wait = if matches!(result, Err(Error::Throttled)) {
        i64::try_from(api.cooldown())
            .unwrap_or(i64::MAX)
            .saturating_mul(1000)
    } else {
        2200
    };
    store.defer(now().saturating_add(wait))?;
    result
}

const PAGE: usize = 250;
const STARTUP_PAGE: usize = 20;

#[derive(serde::Serialize)]
pub struct HistoryUpdate {
    rows: Vec<Submission>,
    observed: i64,
    full: bool,
}

// Require a common boundary ID so a shifting offset cannot silently skip a row.
// Stage the complete scan before changing the last good history in SQLite.
fn scan_history(
    size: usize,
    newest: Option<i64>,
    mut fetch: impl FnMut(usize) -> Result<Vec<Submission>>,
) -> Result<Vec<Submission>> {
    let mut rows: Vec<Submission> = Vec::new();
    let mut paged = false;
    loop {
        // Codeforces offsets start at one. Repeat the last row on each page.
        let page = fetch(rows.len().max(1))?;
        // IDs descend. Stop even if a previously public boundary ID is now hidden.
        let done =
            page.len() < size || newest.is_some_and(|id| page.last().is_some_and(|s| s.id <= id));
        if page.windows(2).any(|pair| pair[0].id <= pair[1].id) {
            return Err(Error::InvalidResponse);
        }
        if let Some(last) = rows.last() {
            if page.first().map(|s| s.id) != Some(last.id) {
                return Err(Error::HistoryChanged);
            }
            paged = true;
            rows.pop();
        }
        rows.extend(page);
        if done {
            break;
        }
    }
    if paged {
        let mut head = fetch(1)?;
        if !head
            .iter()
            .map(|s| s.id)
            .eq(rows[..size].iter().map(|s| s.id))
        {
            return Err(Error::HistoryChanged);
        }
        rows[..size].swap_with_slice(&mut head);
    }
    Ok(rows)
}

#[derive(serde::Deserialize)]
pub enum Refresh {
    Startup,
    Account(String),
    Catalog,
}

pub fn refresh(store: &mut Store, request: Refresh) -> Result<Option<HistoryUpdate>> {
    match request {
        Refresh::Startup => {
            let Some((active, newest)) = store.active_history()? else {
                return Ok(None);
            };
            let name = handle(&active)?;
            let rows = scan_history(STARTUP_PAGE, newest, |from| {
                read(store, |api| api.history(name, from, STARTUP_PAGE))
            })?;
            let observed = now();
            let full = newest.is_none();
            store.merge_history(name, &rows, observed, full)?;
            return Ok(Some(HistoryUpdate {
                rows,
                observed,
                full,
            }));
        }
        Refresh::Account(input) => {
            let name = handle(&input)?;
            let profile = read(store, |api| api.profile(name))?;
            store.profile(&profile, now())?;
            let history = scan_history(PAGE, None, |from| {
                read(store, |api| api.history(&profile.handle, from, PAGE))
            })?;
            store.history(&profile.handle, &history, now())?;
        }
        Refresh::Catalog => {
            let rows = read(store, Api::catalog)?;
            store.catalog(&rows, now())?;
        }
    }
    Ok(None)
}

#[cfg(test)]
mod tests {
    use super::*;
    fn page(total: usize, from: usize) -> Vec<Submission> {
        (1..=total)
            .rev()
            .skip(from - 1)
            .take(PAGE)
            .map(|id| {
                serde_json::from_value(serde_json::json!({
                "id":id,"creationTimeSeconds":id,"testset":"TESTS","programmingLanguage":"Example",
                "problem":{"name":"Sample","index":"A"}
            })).unwrap()
            })
            .collect()
    }

    #[test]
    fn startup_reads_only_through_the_cached_head() {
        for (latest, expected) in [
            (100, vec![1]),
            (81, vec![1]),
            (80, vec![1, 20, 1]),
            (55, vec![1, 20, 39, 1]),
        ] {
            let mut offsets = vec![];
            let rows = scan_history(STARTUP_PAGE, Some(latest), |from| {
                offsets.push(from);
                let mut rows = page(100, from);
                rows.truncate(STARTUP_PAGE);
                Ok(rows)
            })
            .unwrap();
            assert_eq!(offsets, expected);
            assert!(
                rows.iter()
                    .take_while(|r| r.id > latest)
                    .map(|s| s.id)
                    .eq((latest + 1..=100).rev())
            );
        }
    }

    #[test]
    fn startup_skips_guests_and_respects_cooldown() {
        let mut db = Store::init(rusqlite::Connection::open_in_memory().unwrap()).unwrap();
        assert!(refresh(&mut db, Refresh::Startup).unwrap().is_none());
        assert_eq!(db.next_request().unwrap(), 0);
        db.profile(&serde_json::from_str(r#"{"handle":"Example"}"#).unwrap(), 1)
            .unwrap();
        db.defer(now() + 60000).unwrap();
        assert!(matches!(
            refresh(&mut db, Refresh::Startup),
            Err(Error::Throttled)
        ));
    }

    #[test]
    fn history_exhausts_pages_without_duplicate_boundaries() {
        for total in [0, 51, PAGE, 2 * PAGE - 1, 2 * PAGE + 3] {
            let mut offsets = vec![];
            let rows = scan_history(PAGE, None, |from| {
                offsets.push(from);
                Ok(page(total, from))
            })
            .unwrap();
            assert!(rows.iter().map(|s| s.id).eq((1..=total as i64).rev()));
            if total == PAGE {
                assert_eq!(offsets, [1, PAGE, 1]);
            }
        }
    }

    #[test]
    fn history_rejects_missing_overlap_changed_head_and_failed_tail() {
        let mut calls = 0;
        assert!(matches!(
            scan_history(PAGE, None, |from| {
                calls += 1;
                Ok(page(if calls == 3 { PAGE + 2 } else { PAGE + 1 }, from))
            }),
            Err(Error::HistoryChanged)
        ));
        assert!(matches!(
            scan_history(PAGE, None, |_| Ok(page(PAGE, 1))),
            Err(Error::HistoryChanged)
        ));
        assert!(matches!(
            scan_history(PAGE, None, |from| if from == 1 {
                Ok(page(PAGE, 1))
            } else {
                Err(Error::Throttled)
            }),
            Err(Error::Throttled)
        ));
    }

    #[test]
    fn only_one_retry_and_no_retry_on_access_denial() {
        for (cause, expected) in [(Error::Timeout, 2), (Error::Restricted, 1)] {
            let db = Store::init(rusqlite::Connection::open_in_memory().unwrap()).unwrap();
            let mut calls = 0;
            let result = read::<()>(&db, |api| {
                calls += 1;
                assert!(calls <= expected);
                api.method = "user.info";
                Err(if cause == Error::Timeout {
                    Error::Timeout
                } else {
                    Error::Restricted
                })
            });
            assert!(
                matches!(result, Err(Error::Sync {attempts, cause: code, ..}) if attempts == expected && *code == cause)
            );
            assert!(db.next_request().unwrap() > now());
        }
    }

    #[test]
    fn spacing_and_global_cooldown() {
        let db = Store::init(rusqlite::Connection::open_in_memory().unwrap()).unwrap();
        read(&db, |_| Ok(())).unwrap();
        assert!(db.next_request().unwrap() - now() > 2100);
        let result = read::<()>(&db, |_| Err(Error::Throttled));
        assert_eq!(result, Err(Error::Throttled));
        assert_eq!(read::<()>(&db, |_| panic!()), Err(Error::Throttled));
    }
}
