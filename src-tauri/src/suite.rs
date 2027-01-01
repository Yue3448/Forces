use crate::domain::{Error, Result};
use serde_json::{Value, json};
use std::io::{BufRead, BufReader, Write};
use std::process::{ChildStdin, Command, Stdio};
use std::sync::Mutex;
use tauri::ipc::Channel;

#[derive(Default)]
struct Slot {
    sequence: u32,
    active: Option<ChildStdin>,
    busy: bool,
    blocked: bool,
}

static SLOT: Mutex<Slot> = Mutex::new(Slot {
    sequence: 0,
    active: None,
    busy: false,
    blocked: false,
});

// Dropping the pipe requests a stop. The slot stays busy through cgroup verification.
pub fn cancel(id: u64) -> Result<Value> {
    let mut slot = SLOT.lock().map_err(|_| Error::Unavailable)?;
    let stopped = u64::from(slot.sequence) == id && slot.active.take().is_some();
    Ok(Value::Bool(stopped))
}

#[tauri::command]
pub async fn run_suite(request: Value, progress: Channel<Value>) -> Result<Vec<Value>> {
    tauri::async_runtime::spawn_blocking(move || run(request, |event| progress.send(event).is_ok()))
        .await
        .map_err(|_| Error::Unavailable)?
}

fn run(request: Value, mut send: impl FnMut(Value) -> bool) -> Result<Vec<Value>> {
    let mut input = serde_json::to_vec(&request).map_err(|_| Error::InvalidResponse)?;
    if request["action"] != "suite" || input.len() > 512 * 1024 {
        return Err(Error::InvalidResponse);
    }
    input.push(b'\n');
    let mut slot = SLOT.lock().map_err(|_| Error::Unavailable)?;
    if slot.blocked {
        return Ok(vec![json!({"kind":"done","status":"cleanup unconfirmed"})]);
    }
    if slot.busy {
        return Err(Error::Busy);
    }
    let mut child = Command::new("/usr/bin/python3")
        .args(["-ISB", "-c", include_str!("../runner.py")])
        .current_dir("/")
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|_| Error::Unavailable)?;
    slot.busy = true;
    slot.sequence = slot.sequence.wrapping_add(1);
    let id = slot.sequence;
    drop(slot);

    let mut pipe = child.stdin.take().unwrap();
    let sent = pipe.write_all(&input).is_ok();
    SLOT.lock().map_err(|_| Error::Unavailable)?.active = Some(pipe);
    if !sent || !send(json!({"kind":"job","id":id})) {
        cancel(id.into())?;
    }

    // Return a final snapshot too, since IPC callbacks can arrive after invoke resolves.
    let mut events = Vec::new();
    let reader = BufReader::new(child.stdout.take().unwrap());
    for line in reader.lines() {
        let Some(event) = line
            .ok()
            .and_then(|s| serde_json::from_str::<Value>(&s).ok())
        else {
            cancel(id.into())?;
            break;
        };
        if !send(event.clone()) {
            cancel(id.into())?;
        }
        events.push(event);
    }
    let exited = child.wait().is_ok_and(|s| s.success());
    let mut slot = SLOT.lock().map_err(|_| Error::Unavailable)?;
    slot.active = None;
    slot.busy = false;
    let done = events.last().filter(|v| v["kind"] == "done");
    if !exited || done.is_none_or(|v| v["status"] == "cleanup unconfirmed") {
        slot.blocked = true;
        events.push(json!({"kind":"done","status":"cleanup unconfirmed"}));
    }
    Ok(events)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reject_invalid_request_without_running() {
        assert_eq!(
            run(json!({"action":"run"}), |_| true),
            Err(Error::InvalidResponse)
        );
        assert_eq!(
            run(
                json!({"action":"suite","source":"a".repeat(512*1024)}),
                |_| true
            ),
            Err(Error::InvalidResponse)
        );
    }

    #[test]
    fn validates_embedded_protocol() {
        let events=run(json!({"action":"suite","language":"Python","runtime":"python2","source":"pass","inputs":[""],"seconds":2}), |_|true).unwrap();
        assert_eq!(
            events,
            vec![json!({"kind":"done","status":"invalid suite"})]
        );
    }

    #[test]
    #[ignore = "requires a working host sandbox and a systemd user session"]
    fn suite_stop_and_restart() {
        let mut job_id = 0;
        let req = json!({"action":"suite","language":"Python","runtime":"python3","source":"import time\nx=input()\nif x=='slow': time.sleep(8)\nprint(x)","inputs":["one","slow","three"],"seconds":10});
        let events = run(req.clone(), |event| {
            if event["kind"] == "job" {
                job_id = event["id"].as_u64().unwrap();
            }
            if event["kind"] == "start" && event["index"] == 1 {
                std::thread::sleep(std::time::Duration::from_millis(300));
                assert_eq!(run(req.clone(), |_| true), Err(Error::Busy));
                assert_eq!(cancel(job_id + 1), Ok(json!(false)));
                assert_eq!(cancel(job_id), Ok(json!(true)));
            }
            true
        })
        .unwrap();
        assert_eq!(events[1]["output"], "one\n");
        assert_eq!(events[3]["status"], "cancelled");
        assert_eq!(events[4]["status"], "cancelled");
        assert_eq!(events.len(), 5);
        let mut again = req;
        again["inputs"] = json!(["two"]);
        let events = run(again, |_| true).unwrap();
        assert_eq!(events[1]["output"], "two\n");
        assert_eq!(events[2]["status"], "finished");
    }
}
