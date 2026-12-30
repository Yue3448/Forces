mod api;
mod domain;
mod store;
mod sync;

use domain::{Error, Result};
use std::os::unix::fs::PermissionsExt;
use std::sync::{Arc, Mutex};
use store::{Snapshot, Store};
use tauri::{Manager, State};

type Database = Arc<Mutex<Store>>;

async fn worker<T: Send + 'static>(
    db: State<'_, Database>,
    action: impl FnOnce(&mut Store) -> Result<T> + Send + 'static,
) -> Result<T> {
    let db = db.inner().clone();
    let result = tauri::async_runtime::spawn_blocking(move || {
        let mut store = db.try_lock().map_err(|_| Error::Busy)?;
        action(&mut store)
    })
    .await
    .map_err(|_| Error::Storage)?;
    // Log only a closed set of codes. No request URLs, parameters or remote text.
    if let Err(code) = &result {
        eprintln!("Forces operation failed: {code:?}")
    }
    result
}

#[tauri::command]
async fn snapshot(db: State<'_, Database>, page: u32) -> Result<Snapshot> {
    worker(db, move |s| s.snapshot(page)).await
}

#[tauri::command]
async fn synchronize(db: State<'_, Database>, request: sync::Refresh) -> Result<()> {
    worker(db, move |s| sync::refresh(s, request)).await
}

fn main() {
    let result = tauri::Builder::default()
        .setup(|app| {
            let path = app.path().app_data_dir()?;
            std::fs::create_dir_all(&path)?;
            std::fs::set_permissions(&path, std::fs::Permissions::from_mode(0o700))?;
            let file = path.join("forces.sqlite3");
            let db = rusqlite::Connection::open(&file)?;
            std::fs::set_permissions(file, std::fs::Permissions::from_mode(0o600))?;
            let store = Store::init(db).map_err(
                |_| "Storage unavailable. Close other instances and check schema version.",
            )?;
            app.manage(Arc::new(Mutex::new(store)));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![snapshot, synchronize])
        .run(tauri::generate_context!());
    if result.is_err() {
        eprintln!("Forces could not start. Check desktop and data directory access.");
        std::process::exit(1)
    }
}
