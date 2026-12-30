use crate::{
    api::Api,
    domain::{Error, Result, handle},
    store::Store,
};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

fn now() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as i64
}

fn read<T>(store: &Store, fetch: impl FnOnce(&mut Api) -> Result<T>) -> Result<T> {
    let delay = store.next_request()? - now();
    if delay > 2200 {
        return Err(Error::Throttled);
    }
    if delay > 0 {
        std::thread::sleep(Duration::from_millis(delay as u64))
    }
    store.defer(now() + 2200)?;
    let mut api = Api::default();
    let result = fetch(&mut api);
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
    fn spacing_and_global_cooldown() {
        let db = Store::init(rusqlite::Connection::open_in_memory().unwrap()).unwrap();
        read(&db, |_| Ok(())).unwrap();
        assert!(db.next_request().unwrap() - now() > 2100);
        let result = read::<()>(&db, |_| Err(Error::Throttled));
        assert_eq!(result, Err(Error::Throttled));
        assert_eq!(read::<()>(&db, |_| panic!()), Err(Error::Throttled));
    }
}
