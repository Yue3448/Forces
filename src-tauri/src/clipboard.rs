// Desktop actions are restricted to the bundled main window by the manifest.
use crate::domain::{Error, Result};
use crate::statement::{Availability, statement};
#[cfg(target_os = "linux")]
use gtk::{Clipboard, gdk, gio};
use serde::Serialize;

#[cfg(windows)]
mod windows;
#[cfg(windows)]
pub use windows::*;

pub const MAX_BYTES: usize = 1024 * 1024;

pub fn official_url(id: u64, index: &str) -> Result<String> {
    match statement(Some(id), index.to_owned()) {
        Availability::Unsupported { url } => Ok(url),
        _ => Err(Error::Unavailable),
    }
}

#[cfg(target_os = "linux")]
#[tauri::command]
pub async fn open_problem_page(contest_id: u64, index: String) -> Result<()> {
    let url = official_url(contest_id, &index)?;
    gio::AppInfo::launch_default_for_uri(&url, None::<&gio::AppLaunchContext>)
        .map_err(|_| Error::Unavailable)
}

#[derive(Serialize)]
pub struct Clip {
    format: &'static str,
    data: String,
}

#[cfg(any(test, target_os = "linux"))]
fn decode_target(bytes: Vec<u8>) -> Option<String> {
    let utf16 = match bytes.get(..2) {
        Some([0xff, 0xfe]) => Some(u16::from_le_bytes as fn([u8; 2]) -> u16),
        Some([0xfe, 0xff]) => Some(u16::from_be_bytes as fn([u8; 2]) -> u16),
        _ => None,
    };
    let text = if let Some(decode) = utf16 {
        let (chunks, rest) = bytes.as_chunks::<2>();
        if !rest.is_empty() {
            return None;
        }
        let units: Vec<_> = chunks.iter().copied().map(decode).collect();
        String::from_utf16(&units).ok()?
    } else {
        String::from_utf8(bytes).ok()?
    };
    Some(text)
}

#[cfg(any(test, target_os = "linux"))]
fn html_text(bytes: Vec<u8>) -> Option<String> {
    let text = decode_target(bytes)?;
    let html = text.trim_start_matches('\u{feff}').trim_end_matches('\0');
    (!html.trim().is_empty() && html.len() <= MAX_BYTES && !html.contains('\0'))
        .then(|| html.to_owned())
}

#[cfg(target_os = "linux")]
fn request_text(board: &Clipboard, send: tokio::sync::oneshot::Sender<Result<Clip>>) {
    if send.is_closed() {
        return;
    }
    board.request_text(move |_, text| {
        let clip = text
            .filter(|s| s.len() <= MAX_BYTES && !s.trim().is_empty())
            .map(|s| Clip {
                format: "text",
                data: s.to_owned(),
            })
            .ok_or(Error::Unavailable);
        let _ = send.send(clip);
    });
}

#[cfg(target_os = "linux")]
#[tauri::command]
pub async fn read_statement_clipboard(
    app: tauri::AppHandle,
    plain_only: Option<bool>,
) -> Result<Clip> {
    let (send, receive) = tokio::sync::oneshot::channel();
    app.run_on_main_thread(move || {
        let board = Clipboard::get(&gdk::SELECTION_CLIPBOARD);
        if plain_only == Some(true) {
            request_text(&board, send);
            return;
        }
        board.request_contents(&gdk::Atom::intern("text/html"), move |board, selection| {
            if (1..=MAX_BYTES as i32).contains(&selection.length())
                && let Some(data) = html_text(selection.data())
            {
                let _ = send.send(Ok(Clip {
                    format: "html",
                    data,
                }));
                return;
            }
            request_text(board, send);
        });
    })
    .map_err(|_| Error::Unavailable)?;
    tokio::time::timeout(std::time::Duration::from_secs(8), receive)
        .await
        .map_err(|_| Error::Unavailable)?
        .map_err(|_| Error::Unavailable)?
}

#[test]
fn decodes_html_targets_without_guessing_an_encoding() {
    assert_eq!(
        html_text(b"<p>x</p>\0".to_vec()).as_deref(),
        Some("<p>x</p>")
    );
    let bytes = [0xff, 0xfe]
        .into_iter()
        .chain("<p>т</p>".encode_utf16().flat_map(u16::to_le_bytes))
        .collect();
    assert_eq!(html_text(bytes).as_deref(), Some("<p>т</p>"));
    for bytes in [
        vec![0xff, 0xfe, 0],
        vec![0xff],
        vec![0],
        vec![b'a', 0, b'b'],
    ] {
        assert!(html_text(bytes).is_none());
    }
}

#[derive(Serialize)]
pub struct Inspection {
    targets: Vec<String>,
    formats: Vec<Payload>,
}

#[derive(Serialize)]
struct Payload {
    name: String,
    bytes: Option<usize>,
    text: Option<String>,
}

#[cfg(target_os = "linux")]
const INSPECTABLE: [&str; 4] = [
    "text/plain",
    "text/plain;charset=utf-8",
    "UTF8_STRING",
    "text/html",
];

// Enumerate names, but never request browser-specific identifiers, URLs or files.
#[cfg(target_os = "linux")]
fn read_next(
    board: &Clipboard,
    mut result: Inspection,
    mut pending: Vec<String>,
    send: tokio::sync::oneshot::Sender<Result<Inspection>>,
) {
    if send.is_closed() {
        return;
    }
    let Some(name) = pending.pop() else {
        let _ = send.send(Ok(result));
        return;
    };
    board.request_contents(&gdk::Atom::intern(&name), move |board, data| {
        let bytes = usize::try_from(data.length()).ok();
        let text = match bytes {
            Some(0) => Some(String::new()),
            Some(n) if n <= MAX_BYTES => decode_target(data.data()),
            _ => None,
        };
        result.formats.push(Payload { name, bytes, text });
        read_next(board, result, pending, send);
    });
}

#[cfg(target_os = "linux")]
#[tauri::command]
pub async fn inspect_statement_clipboard(app: tauri::AppHandle) -> Result<Inspection> {
    let (send, receive) = tokio::sync::oneshot::channel();
    app.run_on_main_thread(move || {
        let board = Clipboard::get(&gdk::SELECTION_CLIPBOARD);
        board.request_contents(&gdk::Atom::intern("TARGETS"), move |board, data| {
            let Some(atoms) = data.targets() else {
                let _ = send.send(Err(Error::Unavailable));
                return;
            };
            let targets: Vec<_> = atoms
                .into_iter()
                .map(|atom| atom.name().to_string())
                .collect();
            let pending = INSPECTABLE
                .iter()
                .rev()
                .filter_map(|mime| {
                    targets
                        .iter()
                        .find(|t| t.eq_ignore_ascii_case(mime))
                        .cloned()
                })
                .collect();
            read_next(
                board,
                Inspection {
                    targets,
                    formats: vec![],
                },
                pending,
                send,
            );
        });
    })
    .map_err(|_| Error::Unavailable)?;
    tokio::time::timeout(std::time::Duration::from_secs(8), receive)
        .await
        .map_err(|_| Error::Unavailable)?
        .map_err(|_| Error::Unavailable)?
}

#[test]
fn inspection_preserves_transport_characters() {
    let raw = "\u{feff}aᵢ ≤ 10⁹\r\n\0";
    for data in [
        raw.as_bytes().to_vec(),
        raw.encode_utf16().flat_map(u16::to_be_bytes).collect(),
    ] {
        assert_eq!(decode_target(data).as_deref(), Some(raw));
    }
}

#[cfg(any(test, windows))]
fn windows_text(bytes: &[u8]) -> Option<String> {
    let (pairs, _) = bytes.as_chunks::<2>();
    let end = pairs.iter().position(|pair| *pair == [0, 0])?;
    let units: Vec<_> = pairs[..end]
        .iter()
        .copied()
        .map(u16::from_le_bytes)
        .collect();
    String::from_utf16(&units)
        .ok()
        .map(|s| s.replace("\r\n", "\n"))
}

#[cfg(any(test, windows))]
fn windows_html(bytes: &[u8]) -> Option<String> {
    // CF_HTML offsets count UTF-8 bytes. Exclude the metadata (including
    // SourceURL) and unselected browser content from the renderer.
    let end = bytes.iter().position(|&b| b == 0).unwrap_or(bytes.len());
    let text = std::str::from_utf8(&bytes[..end]).ok()?;
    let header = text.split('<').next()?;
    let offset = |key| {
        header
            .lines()
            .find_map(|line| line.strip_prefix(key))?
            .trim()
            .parse::<usize>()
            .ok()
    };
    let start = offset("StartFragment:")?;
    if start < header.len() {
        return None;
    }
    text.get(start..offset("EndFragment:")?).map(str::to_owned)
}

#[test]
fn windows_clipboard_decodes_only_the_selection() {
    let text: Vec<_> = "т\r\n≤\0padding"
        .encode_utf16()
        .flat_map(u16::to_le_bytes)
        .collect();
    assert_eq!(windows_text(&text).as_deref(), Some("т\n≤"));
    assert_eq!(windows_text(&[65, 0]), None);
    assert_eq!(windows_text(&[0, 216, 0, 0]), None);
    let header = "Version:1.0\r\nStartFragment:0000\r\nEndFragment:0000\r\nSourceURL:https://example.invalid/\r\n<html>";
    let start = header.len();
    let fragment = "<p>т</p>";
    let html = header.replacen("0000", &format!("{start:04}"), 1).replacen(
        "0000",
        &format!("{:04}", start + fragment.len()),
        1,
    ) + fragment
        + "</html>\0";
    assert_eq!(windows_html(html.as_bytes()).as_deref(), Some(fragment));
    assert_eq!(windows_html(b"StartFragment:4\nEndFragment:999999\n"), None);
}
