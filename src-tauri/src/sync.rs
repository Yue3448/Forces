use crate::{
    api::Api,
    domain::{Error, Result, handle},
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
            let history = read(store, |api| api.history(&profile.handle))?;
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
