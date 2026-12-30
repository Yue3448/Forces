use crate::domain::{Error, Problem, Profile, Result, Submission};
use reqwest::{blocking::Client, header, redirect};
use serde::{Deserialize, de::DeserializeOwned};
use std::{
    io::Read,
    time::{Duration, SystemTime},
};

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
        Envelope::Failure { .. } => Err(Error::Unavailable),
    }
}

#[derive(Deserialize)]
struct Catalog {
    problems: Vec<Problem>,
}

#[derive(Default)]
pub struct Api {
    retry_after: u64,
}

impl Api {
    pub fn cooldown(&self) -> u64 {
        self.retry_after.max(30)
    }

    fn get<T: DeserializeOwned>(
        &mut self,
        method: &str,
        params: &[(&str, &str)],
        limit: u64,
    ) -> Result<T> {
        let client = Client::builder()
            .user_agent("Forces/0.2 (personal desktop client)")
            .redirect(redirect::Policy::none())
            .https_only(true)
            .connect_timeout(Duration::from_secs(8))
            .timeout(Duration::from_secs(40))
            .build()
            .map_err(|_| Error::Offline)?;
        let response = client
            .get(format!("https://codeforces.com/api/{method}"))
            .query(params)
            .send()
            .map_err(|_| Error::Offline)?;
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
            .is_some_and(|s| s.split(';').next() == Some("application/json"))
        {
            return Err(Error::Restricted);
        }
        let success = response.status().is_success();
        let mut bytes = Vec::new();
        response
            .take(limit + 1)
            .read_to_end(&mut bytes)
            .map_err(|_| Error::Offline)?;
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
        if rows.len() != 1 || !rows[0].handle.eq_ignore_ascii_case(handle) {
            return Err(Error::Unavailable);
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

    pub fn history(&mut self, handle: &str) -> Result<Vec<Submission>> {
        let rows: Vec<Submission> = self.get(
            "user.status",
            &[("handle", handle), ("from", "1"), ("count", "50")],
            2 * 1024 * 1024,
        )?;
        if rows.len() > 50 || rows.iter().any(|r| r.id <= 0 || !r.problem.valid()) {
            return Err(Error::InvalidResponse);
        }
        Ok(rows)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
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
