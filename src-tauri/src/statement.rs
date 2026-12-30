// The public API has no statement source. Resolve only the official fallback,
// never accept a renderer-supplied URL or probe the website for availability.
use serde::Serialize;

#[derive(Debug, PartialEq, Serialize)]
#[serde(tag = "status", rename_all = "camelCase")]
pub enum Availability {
    MissingIdentity,
    Unsupported { url: String },
}

#[tauri::command]
pub fn statement(contest_id: Option<u64>, index: String) -> Availability {
    let Some(id @ 1..=9_007_199_254_740_991) = contest_id else {
        return Availability::MissingIdentity;
    };
    if index.is_empty() || !index.bytes().all(|c| c.is_ascii_alphanumeric()) {
        return Availability::MissingIdentity;
    }
    Availability::Unsupported {
        url: format!("https://codeforces.com/problemset/problem/{id}/{index}"),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolves_exact_index_without_network() {
        for (id, index) in [(2304, "A"), (123, "D2"), (456, "AA")] {
            assert_eq!(
                serde_json::to_value(statement(Some(id), index.into())).unwrap(),
                serde_json::json!({"status":"unsupported", "url":format!("https://codeforces.com/problemset/problem/{id}/{index}")})
            );
        }
    }

    #[test]
    fn refuses_ambiguous_or_unsafe_links() {
        for id in [None, Some(0), Some(u64::MAX)] {
            assert_eq!(statement(id, "A".into()), Availability::MissingIdentity);
        }
        for index in ["", "../A", "A?locale=en", "A%2F", "#", "A\n"] {
            assert_eq!(
                statement(Some(123), index.into()),
                Availability::MissingIdentity
            );
        }
    }
}

mod companion;
mod html;

use serde::Deserialize;
use serde_json::Value;
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::Duration;

type Result<T> = std::result::Result<T, &'static str>;
const MAX: usize = 1024 * 1024;

#[derive(Deserialize, Serialize, Debug, PartialEq)]
struct Sample {
    input: String,
    output: String,
}

#[derive(Serialize, Debug)]
pub struct Import {
    companion: bool,
    title: String,
    body: Vec<Value>,
    tests: Vec<Sample>,
    batch: bool,
    incomplete: bool,
    locale: Option<String>,
    identified: bool,
}

fn matches_url(url: &str, id: u64, index: &str) -> bool {
    let path = url
        .split(['?', '#'])
        .next()
        .unwrap_or("")
        .trim_end_matches('/');
    path == format!("https://codeforces.com/problemset/problem/{id}/{index}")
        || path == format!("https://codeforces.com/contest/{id}/problem/{index}")
}

fn parse(data: &str, id: u64, index: &str) -> Result<Import> {
    if data.len() > MAX
        || !matches!(
            statement(Some(id), index.to_owned()),
            Availability::Unsupported { .. }
        )
    {
        return Err("Invalid problem or file larger than 1 MiB.");
    }
    let data = data.trim_start_matches('\u{feff}').trim_start();
    if data.starts_with('{') {
        companion::parse(data, id, index)
    } else {
        html::parse(data, id, index)
    }
}

#[tauri::command]
pub async fn import_statement(data: String, contest_id: u64, index: String) -> Result<Import> {
    tauri::async_runtime::spawn_blocking(move || parse(&data, contest_id, &index))
        .await
        .map_err(|_| "Cannot read this file.")?
}

static RECEIVER: AtomicU64 = AtomicU64::new(0);

#[tauri::command]
pub fn stop_receiver(token: u64) {
    let _ = RECEIVER.compare_exchange(token, 0, Ordering::SeqCst, Ordering::SeqCst);
}

#[tauri::command]
pub async fn receive_samples(token: u64, contest_id: u64, index: String) -> Result<Import> {
    if token == 0
        || RECEIVER
            .compare_exchange(0, token, Ordering::SeqCst, Ordering::SeqCst)
            .is_err()
    {
        return Err("A receiver is already listening.");
    }
    let result = tauri::async_runtime::spawn_blocking(move || {
        companion::receive(contest_id, &index, Duration::from_secs(60), || {
            RECEIVER.load(Ordering::SeqCst) == token
        })
    })
    .await;
    stop_receiver(token);
    result.map_err(|_| "Receiver unavailable.")?
}

#[cfg(test)]
mod import_tests {
    use super::*;
    const HTML: &str = include_str!("statement/fixtures/synthetic.html");
    const JSON: &str = include_str!("statement/fixtures/companion.json");

    #[test]
    fn exact_samples_from_both_formats() {
        for file in [HTML, JSON] {
            let item = parse(file, 2304, "A").unwrap();
            assert!(item.batch && item.identified);
            assert_eq!(
                item.tests,
                vec![
                    Sample {
                        input: "7\n".into(),
                        output: "49\n".into()
                    },
                    Sample {
                        input: " 4\n\n".into(),
                        output: "16\n".into()
                    }
                ]
            );
            assert!(parse(file, 2305, "A").is_err());
            assert!(parse(file, 2304, "A1").is_err());
        }
    }

    #[test]
    fn inert_render_tree() {
        let html=HTML.replace("fixture",r#"<script>alert(1)</script><img src="https://invalid/" onerror="never()" alt="figure"><iframe src="file:///"></iframe>"#);
        let item = parse(&html, 2304, "A").unwrap();
        assert_eq!(item.locale.as_deref(), Some("en"));
        assert!(item.incomplete);
        let tree = serde_json::to_string(&item.body).unwrap();
        for token in [
            "alert(", "never(", "https:", "file:", "iframe", "script", "onclick",
        ] {
            assert!(!tree.contains(token))
        }
        for token in [
            "figure",
            "table",
            "$$$x^2$$$",
            "128 MB",
            "2 seconds",
            "One integer",
            "Print its square",
            "Note",
        ] {
            assert!(tree.contains(token))
        }
    }

    #[test]
    fn no_transcripts_as_batch_cases() {
        for file in [
            JSON.replace("false", "true"),
            JSON.replace("stdin", "file"),
            HTML.replace("note", "interaction"),
            HTML.replace("standard input", "input.txt"),
        ] {
            assert!(!parse(&file, 2304, "A").unwrap().batch);
        }
    }

    #[test]
    fn invalid_imports() {
        for file in [
            HTML.replace("class=\"output\"", "class=\"other\""),
            JSON.replace("codeforces.com", "example.org"),
            "captcha".into(),
            "X".repeat(MAX + 1),
        ] {
            assert!(parse(&file, 2304, "A").is_err());
        }
    }
}
