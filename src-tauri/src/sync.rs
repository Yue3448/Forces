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

// Require a common boundary ID so a shifting offset cannot silently skip a row.
// Stage the complete scan before changing the last good history in SQLite.
fn full_history(
    mut fetch: impl FnMut(usize) -> Result<Vec<Submission>>,
) -> Result<Vec<Submission>> {
    let mut rows: Vec<Submission> = Vec::new();
    loop {
        // Codeforces offsets start at one. Repeat the last row on each page.
        let page = fetch(rows.len().max(1))?;
        let done = page.len() < PAGE;
        if page.windows(2).any(|pair| pair[0].id <= pair[1].id) {
            return Err(Error::InvalidResponse);
        }
        if let Some(last) = rows.last() {
            if page.first().map(|s| s.id) != Some(last.id) {
                return Err(Error::HistoryChanged);
            }
            rows.pop();
        }
        rows.extend(page);
        if done {
            break;
        }
    }
    if rows.len() >= PAGE {
        let mut head = fetch(1)?;
        if !head
            .iter()
            .map(|s| s.id)
            .eq(rows[..PAGE].iter().map(|s| s.id))
        {
            return Err(Error::HistoryChanged);
        }
        rows[..PAGE].swap_with_slice(&mut head);
    }
    Ok(rows)
}

#[derive(serde::Deserialize)]
pub enum Refresh {
    Account(String),
    Catalog,
}

pub fn refresh(store: &mut Store, request: Refresh) -> Result<()> {
    match request {
        Refresh::Account(input) => {
            let name = handle(&input)?;
            let profile = read(store, |api| api.profile(name))?;
            store.profile(&profile, now())?;
            let history =
                full_history(|from| read(store, |api| api.history(&profile.handle, from, PAGE)))?;
            store.history(&profile.handle, &history, now())
        }
        Refresh::Catalog => {
            let rows = read(store, Api::catalog)?;
            store.catalog(&rows, now())
        }
    }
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
    fn history_exhausts_pages_without_duplicate_boundaries() {
        for total in [0, 51, PAGE, 2 * PAGE - 1, 2 * PAGE + 3] {
            let mut offsets = vec![];
            let rows = full_history(|from| {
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
            full_history(|from| {
                calls += 1;
                Ok(page(if calls == 3 { PAGE + 2 } else { PAGE + 1 }, from))
            }),
            Err(Error::HistoryChanged)
        ));
        assert!(matches!(
            full_history(|_| Ok(page(PAGE, 1))),
            Err(Error::HistoryChanged)
        ));
        assert!(matches!(
            full_history(|from| if from == 1 {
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
