use super::{
    Clip, Error, Inspection, MAX_BYTES, Payload, Result, official_url, windows_html, windows_text,
};
use std::ptr::{null, null_mut};
use windows_sys::{
    Win32::{
        System::{
            DataExchange::{
                CloseClipboard, GetClipboardData, IsClipboardFormatAvailable, OpenClipboard,
                RegisterClipboardFormatW,
            },
            Memory::{GlobalLock, GlobalSize, GlobalUnlock},
            Ole::CF_UNICODETEXT,
        },
        UI::{Shell::ShellExecuteW, WindowsAndMessaging::SW_SHOWNORMAL},
    },
    core::w,
};

#[tauri::command]
pub async fn open_problem_page(contest_id: u64, index: String) -> Result<()> {
    let url: Vec<_> = official_url(contest_id, &index)?
        .encode_utf16()
        .chain([0])
        .collect();
    // SAFETY: Both strings are NUL-terminated. Only the validated HTTPS URL
    // goes to the default handler, with no command line or working directory.
    let result = unsafe {
        ShellExecuteW(
            null_mut(),
            w!("open"),
            url.as_ptr(),
            null(),
            null(),
            SW_SHOWNORMAL,
        )
    };
    if result as isize > 32 {
        Ok(())
    } else {
        Err(Error::Unavailable)
    }
}

struct Clipboard;

impl Drop for Clipboard {
    fn drop(&mut self) {
        // SAFETY: Created only after opening the clipboard on this worker thread.
        unsafe {
            CloseClipboard();
        }
    }
}

impl Clipboard {
    fn payload(
        &self,
        format: u32,
        name: &str,
        decode: fn(&[u8]) -> Option<String>,
    ) -> Option<Payload> {
        // SAFETY: Only CF_UNICODETEXT and HTML Format use this path. Both return
        // HGLOBAL storage owned by the clipboard. Bound before reading, borrow
        // only while locked, and release before closing the clipboard.
        unsafe {
            if format == 0 || IsClipboardFormatAvailable(format) == 0 {
                return None;
            }
            let handle = GetClipboardData(format);
            if handle.is_null() {
                return None;
            }
            let size = GlobalSize(handle);
            let mut text = None;
            if (1..=MAX_BYTES).contains(&size) {
                let ptr = GlobalLock(handle);
                if !ptr.is_null() {
                    text = decode(std::slice::from_raw_parts(ptr.cast(), size))
                        .filter(|s| s.len() <= MAX_BYTES && !s.trim().is_empty());
                    GlobalUnlock(handle);
                }
            }
            Some(Payload {
                name: name.into(),
                bytes: Some(size),
                text,
            })
        }
    }

    fn html(&self) -> Option<Payload> {
        // SAFETY: Static NUL-terminated clipboard format name.
        let format = unsafe { RegisterClipboardFormatW(w!("HTML Format")) };
        self.payload(format, "text/html", windows_html)
    }

    fn text(&self) -> Option<Payload> {
        self.payload(CF_UNICODETEXT.into(), "text/plain", windows_text)
    }
}

async fn read<T: Send + 'static>(
    action: impl FnOnce(&Clipboard) -> Result<T> + Send + 'static,
) -> Result<T> {
    let worker = tauri::async_runtime::spawn_blocking(move || {
        // SAFETY: A null owner is valid for read-only access.
        if unsafe { OpenClipboard(null_mut()) } == 0 {
            return Err(Error::Unavailable);
        }
        action(&Clipboard)
    });
    tokio::time::timeout(std::time::Duration::from_secs(8), worker)
        .await
        .map_err(|_| Error::Unavailable)?
        .map_err(|_| Error::Unavailable)?
}

#[tauri::command]
pub async fn read_statement_clipboard(plain_only: Option<bool>) -> Result<Clip> {
    read(move |board| {
        if plain_only != Some(true)
            && let Some(data) = board.html().and_then(|p| p.text)
        {
            return Ok(Clip {
                format: "html",
                data,
            });
        }
        let data = board
            .text()
            .and_then(|p| p.text)
            .ok_or(Error::Unavailable)?;
        Ok(Clip {
            format: "text",
            data,
        })
    })
    .await
}

#[tauri::command]
pub async fn inspect_statement_clipboard() -> Result<Inspection> {
    read(|board| {
        let formats: Vec<_> = [board.text(), board.html()].into_iter().flatten().collect();
        let targets = formats.iter().map(|p| p.name.clone()).collect();
        Ok(Inspection { targets, formats })
    })
    .await
}
