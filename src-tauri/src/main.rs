#![cfg_attr(all(windows, not(debug_assertions)), windows_subsystem = "windows")]

mod api;
mod clipboard;
mod domain;
mod statement;
mod store;
#[cfg(target_os = "linux")]
mod suite;
#[cfg(windows)]
#[path = "suite_windows.rs"]
mod suite;
mod sync;

use domain::{Error, Result};
#[cfg(unix)]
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
async fn snapshot(db: State<'_, Database>) -> Result<Snapshot> {
    worker(db, move |s| s.snapshot()).await
}

#[tauri::command]
async fn synchronize(
    db: State<'_, Database>,
    request: sync::Refresh,
) -> Result<Option<sync::HistoryUpdate>> {
    worker(db, move |s| sync::refresh(s, request)).await
}

#[tauri::command]
async fn clear_catalog(db: State<'_, Database>) -> Result<()> {
    worker(db, Store::clear_catalog).await
}

use serde_json::Value;
#[cfg(target_os = "linux")]
use std::io::Write;
#[cfg(target_os = "linux")]
use std::process::{Command, Stdio};

#[cfg(target_os = "linux")]
#[tauri::command]
async fn helper(service: String, request: Value) -> Result<Value> {
    tauri::async_runtime::spawn_blocking(move || {
        let script = match service.as_str() {
            "runner" if request["action"] == "cancel" => {
                return suite::cancel(request["id"].as_u64().ok_or(Error::InvalidResponse)?);
            }
            "runner" if request["action"] == "discover" => include_str!("../runner.py"),
            "waka" => include_str!("../waka.py"),
            _ => return Err(Error::Unavailable),
        };
        let input = serde_json::to_vec(&request).map_err(|_| Error::InvalidResponse)?;
        if input.len() > 512 * 1024 {
            return Err(Error::Unavailable);
        }
        let mut child = Command::new("/usr/bin/python3")
            .args(["-ISB", "-c", script])
            .current_dir("/")
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .spawn()
            .map_err(|_| Error::Unavailable)?;
        let sent = child.stdin.take().unwrap().write_all(&input);
        let output = child.wait_with_output().map_err(|_| Error::Unavailable)?;
        if sent.is_err() || !output.status.success() {
            return Err(Error::Unavailable);
        }
        serde_json::from_slice(&output.stdout).map_err(|_| Error::InvalidResponse)
    })
    .await
    .map_err(|_| Error::Unavailable)?
}

// Both Python helpers depend on Linux services. Never launch an unsandboxed substitute.
#[cfg(windows)]
#[tauri::command]
async fn helper(service: String, request: Value) -> Result<Value> {
    match (service.as_str(), request["action"].as_str()) {
        ("runner", Some("discover")) => Ok(serde_json::json!({})),
        ("runner", Some("cancel")) => Ok(Value::Bool(false)),
        _ => Err(Error::Unavailable),
    }
}

// Offer multiple native sizes to X11 window managers. Wayland shells
// resolve the installed icon via the desktop file matching the app_id.
#[cfg(target_os = "linux")]
fn set_window_icons(app: &tauri::App) -> std::result::Result<(), Box<dyn std::error::Error>> {
    use gtk::{gdk_pixbuf::Pixbuf, prelude::GtkWindowExt};

    let icons: &[&[u8]] = &[
        include_bytes!("../icons/16x16.png"),
        include_bytes!("../icons/32x32.png"),
        include_bytes!("../icons/48x48.png"),
        include_bytes!("../icons/64x64.png"),
        include_bytes!("../icons/128x128.png"),
        include_bytes!("../icons/256x256.png"),
    ];
    let pixbufs = icons
        .iter()
        .copied()
        .map(Pixbuf::from_read)
        .collect::<std::result::Result<Vec<_>, _>>()?;
    if let Some(window) = app.get_webview_window("main") {
        window.gtk_window()?.set_icon_list(&pixbufs);
    }
    Ok(())
}

fn main() {
    let result = tauri::Builder::default()
        .setup(|app| {
            #[cfg(target_os = "linux")]
            set_window_icons(app)?;
            let path = app.path().app_data_dir()?;
            std::fs::create_dir_all(&path)?;
            #[cfg(unix)]
            std::fs::set_permissions(&path, std::fs::Permissions::from_mode(0o700))?;
            let file = path.join("forces.sqlite3");
            let db = rusqlite::Connection::open(&file)?;
            #[cfg(unix)]
            std::fs::set_permissions(file, std::fs::Permissions::from_mode(0o600))?;
            let store = Store::init(db).map_err(
                |_| "Storage unavailable. Close other instances and check schema version.",
            )?;
            app.manage(Arc::new(Mutex::new(store)));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            snapshot,
            clipboard::read_statement_clipboard,
            clipboard::inspect_statement_clipboard,
            clipboard::open_problem_page,
            store::statements::list_clipboard_statements,
            store::statements::save_clipboard_statement,
            store::statements::delete_clipboard_statement,
            statement::statement,
            statement::import_statement,
            statement::receive_samples,
            statement::stop_receiver,
            synchronize,
            clear_catalog,
            suite::run_suite,
            helper
        ])
        .run(tauri::generate_context!());
    if result.is_err() {
        eprintln!("Forces could not start. Check desktop and data directory access.");
        std::process::exit(1)
    }
}
