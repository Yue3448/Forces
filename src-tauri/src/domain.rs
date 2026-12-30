use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize)]
pub struct Profile {
    pub handle: String,
    rating: Option<i32>,
    rank: Option<String>,
    #[serde(rename = "maxRating")]
    maximum: Option<i32>,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Problem {
    contest_id: Option<u64>,
    index: String,
    #[serde(default)]
    tags: Vec<String>,
    name: String,
    rating: Option<i32>,
}

impl Problem {
    pub fn valid(&self) -> bool {
        !self.name.trim().is_empty() && !self.index.trim().is_empty()
    }
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Submission {
    pub id: i64,
    pub problem: Problem,
    pub creation_time_seconds: u64,
    programming_language: String,
    verdict: Option<String>,
    testset: String,
}

#[derive(Serialize, Debug, PartialEq)]
pub enum Error {
    InvalidHandle,
    Unavailable,
    Offline,
    ClientSetup,
    Timeout,
    Dns,
    Tls,
    Proxy,
    Interrupted,
    UnknownHandle,
    ApiFailure,
    Sync {
        method: &'static str,
        status: Option<u16>,
        attempts: u8,
        elapsed_ms: u64,
        proxy_env: bool,
        cause: Box<Error>,
    },
    Restricted,
    InvalidResponse,
    HistoryChanged,
    Throttled,
    Storage,
    Busy,
}
pub type Result<T> = std::result::Result<T, Error>;

impl From<rusqlite::Error> for Error {
    fn from(_: rusqlite::Error) -> Self {
        Self::Storage
    }
}

pub fn handle(input: &str) -> Result<&str> {
    let value = input.trim();
    if value.is_empty()
        || value.len() > 64
        || !value
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"_.-".contains(&b))
    {
        return Err(Error::InvalidHandle);
    }
    Ok(value)
}

#[test]
fn single_public_handle() {
    assert_eq!(handle(" Ex.A-mple_2 "), Ok("Ex.A-mple_2"));
    for input in ["", "a;b", "x&apiKey=y", "a/b", "a b"] {
        assert_eq!(handle(input), Err(Error::InvalidHandle));
    }
}
