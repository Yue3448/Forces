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
