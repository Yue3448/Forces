use crate::domain::Result;
use serde_json::{Value, json};
use tauri::ipc::Channel;

// No systemd/cgroup/bubblewrap containment on Windows. Keep the IPC contract
// so the editor can display the same terminal status as on an unsupported host.
#[tauri::command]
pub async fn run_suite(request: Value, progress: Channel<Value>) -> Result<Vec<Value>> {
    drop((request, progress));
    Ok(vec![json!({"kind":"done","status":"sandbox unavailable"})])
}
