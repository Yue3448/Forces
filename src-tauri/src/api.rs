use crate::domain::{Error, Problem, Profile, Result, Submission};
use reqwest::{blocking::Client, header, redirect};
use serde::{Deserialize, de::DeserializeOwned};
use std::{
    io::{self, Read},
    sync::OnceLock,
    time::{Duration, SystemTime},
};

// Only fixed categories leave this module. Transport errors may contain URLs.
fn transport(error: &(dyn std::error::Error + 'static)) -> Error {
    let mut source = Some(error);
    while let Some(e) = source {
        if e.is::<native_tls::Error>() {
            return Error::Tls;
        }
        if e.downcast_ref::<reqwest::Error>()
            .is_some_and(reqwest::Error::is_timeout)
        {
            return Error::Timeout;
        }
        if let Some(io) = e.downcast_ref::<io::Error>() {
            match io.kind() {
                io::ErrorKind::TimedOut => return Error::Timeout,
                io::ErrorKind::ConnectionReset
                | io::ErrorKind::ConnectionAborted
                | io::ErrorKind::UnexpectedEof => return Error::Interrupted,
                _ => {}
            }
        }
        // hyper exposes resolver and CONNECT failures without public error types.
        if e.is::<reqwest::Error>() {
            source = e.source();
            continue;
        }
        let description = e.to_string().to_ascii_lowercase();
        if description.contains("dns error") || description.contains("failed to lookup address") {
            return Error::Dns;
        }
        if description.contains("tunnel") || description.contains("proxy authentication") {
            return Error::Proxy;
        }
        source = e.source();
    }
    Error::Offline
}

#[derive(Deserialize)]
#[serde(tag = "status")]
enum Envelope<T> {
    #[serde(rename = "OK")]
    Success { result: T },
    #[serde(rename = "FAILED")]
    Failure { comment: String },
}

fn decode<T: DeserializeOwned>(data: &[u8]) -> Result<T> {
    match serde_json::from_slice(data).map_err(|_| Error::InvalidResponse)? {
        Envelope::Success { result } => Ok(result),
        Envelope::Failure { comment } if comment.to_ascii_lowercase().contains("call limit") => {
            Err(Error::Throttled)
        }
        Envelope::Failure { comment } => {
            let text = comment.to_ascii_lowercase();
            if text.contains("handle")
                && (text.contains("not found")
                    || text.contains("invalid")
                    || text.contains("does not exist"))
            {
                Err(Error::UnknownHandle)
            } else {
                Err(Error::ApiFailure)
            }
        }
    }
}

#[derive(Deserialize)]
struct Catalog {
    problems: Vec<Problem>,
}

// Keep the verified connection available across the scheduler's 2.2 s gaps.
// Initialization runs on the blocking worker and can recover after a setup error.
fn public_client() -> Result<Client> {
    static CLIENT: OnceLock<Client> = OnceLock::new();
    if let Some(client) = CLIENT.get() {
        return Ok(client.clone());
    }
    let client = Client::builder()
        .user_agent("Forces/0.2 (personal desktop client)")
        .redirect(redirect::Policy::none())
        .https_only(true)
        .pool_idle_timeout(Duration::from_secs(10))
        .retry(reqwest::retry::never())
        .connect_timeout(Duration::from_secs(20))
        .timeout(Duration::from_secs(60))
        .build()
        .map_err(|_| Error::ClientSetup)?;
    Ok(CLIENT.get_or_init(|| client).clone())
}

#[derive(Default)]
pub struct Api {
    retry_after: u64,
    pub status: Option<u16>,
    pub method: &'static str,
}

impl Api {
    pub fn cooldown(&self) -> u64 {
        self.retry_after.max(30)
    }

    fn get<T: DeserializeOwned>(
        &mut self,
        method: &'static str,
        params: &[(&str, &str)],
        limit: u64,
    ) -> Result<T> {
        self.method = method;
        let client = public_client()?;
        let response = client
            .get(format!("https://codeforces.com/api/{method}"))
            .query(params)
            .send()
            .map_err(|e| transport(&e))?;
        self.status = Some(response.status().as_u16());
        if let Some(value) = response
            .headers()
            .get(header::RETRY_AFTER)
            .and_then(|v| v.to_str().ok())
        {
            self.retry_after = value
                .parse()
                .ok()
                .or_else(|| {
                    httpdate::parse_http_date(value)
                        .ok()
                        .and_then(|d| d.duration_since(SystemTime::now()).ok())
                        .map(|d| d.as_secs() + 1)
                })
                .unwrap_or_default();
        }
        match response.status().as_u16() {
            407 => return Err(Error::Proxy),
            429 => return Err(Error::Throttled),
            503 if self.retry_after > 0 => return Err(Error::Throttled),
            300..=399 | 401 | 403 => return Err(Error::Restricted),
            200 | 400 => {}
            _ => return Err(Error::Unavailable),
        }
        if !response
            .headers()
            .get(header::CONTENT_TYPE)
            .and_then(|h| h.to_str().ok())
            .is_some_and(|s| {
                s.split(';')
                    .next()
                    .is_some_and(|v| v.trim().eq_ignore_ascii_case("application/json"))
            })
        {
            return Err(Error::Restricted);
        }
        let success = response.status().is_success();
        let mut bytes = Vec::new();
        response
            .take(limit + 1)
            .read_to_end(&mut bytes)
            .map_err(|e| transport(&e))?;
        if bytes.len() as u64 > limit {
            return Err(Error::InvalidResponse);
        }
        let result = decode(&bytes)?;
        if !success {
            return Err(Error::Unavailable);
        }
        Ok(result)
    }

    pub fn profile(&mut self, handle: &str) -> Result<Profile> {
        let mut rows: Vec<Profile> = self.get(
            "user.info",
            &[("handles", handle), ("checkHistoricHandles", "false")],
            256_000,
        )?;
        if rows.is_empty() {
            return Err(Error::UnknownHandle);
        }
        if rows.len() != 1 || !rows[0].handle.eq_ignore_ascii_case(handle) {
            return Err(Error::InvalidResponse);
        }
        Ok(rows.remove(0))
    }

    pub fn catalog(&mut self) -> Result<Vec<Problem>> {
        let data: Catalog = self.get("problemset.problems", &[], 32 * 1024 * 1024)?;
        if data.problems.is_empty() || !data.problems.iter().all(Problem::valid) {
            return Err(Error::InvalidResponse);
        }
        Ok(data.problems)
    }

    pub fn history(&mut self, handle: &str, from: usize, count: usize) -> Result<Vec<Submission>> {
        let rows: Vec<Submission> = self.get(
            "user.status",
            &[
                ("handle", handle),
                ("from", &from.to_string()),
                ("count", &count.to_string()),
            ],
            2 * 1024 * 1024,
        )?;
        if rows.len() > count || rows.iter().any(|r| r.id <= 0 || !r.problem.valid()) {
            return Err(Error::InvalidResponse);
        }
        Ok(rows)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn classify_public_failures() {
        assert_eq!(
            decode::<Vec<i32>>(
                br#"{"status":"FAILED","comment":"handles: User with handle Example not found"}"#
            ),
            Err(Error::UnknownHandle)
        );
        assert_eq!(
            decode::<Vec<i32>>(br#"{"status":"FAILED","comment":"other"}"#),
            Err(Error::ApiFailure)
        );
        assert_eq!(
            transport(&io::Error::from(io::ErrorKind::TimedOut)),
            Error::Timeout
        );
        assert_eq!(
            transport(&io::Error::from(io::ErrorKind::ConnectionReset)),
            Error::Interrupted
        );
        assert_eq!(
            transport(&io::Error::other("dns error: internal text")),
            Error::Dns
        );
    }

    #[test]
    fn rejects_failures() {
        assert_eq!(
            decode::<Vec<i32>>(br#"{"status":"FAILED","comment":"Call limit exceeded"}"#),
            Err(Error::Throttled)
        );
        assert_eq!(decode::<Vec<i32>>(b"<html>"), Err(Error::InvalidResponse));
        assert_eq!(
            decode::<Vec<i32>>(br#"{"status":"OK","result":["bad"]}"#),
            Err(Error::InvalidResponse)
        );
    }
}
