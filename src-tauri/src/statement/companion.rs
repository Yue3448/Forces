use super::*;
use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::time::Instant;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Task {
    url: String,
    name: String,
    tests: Vec<Sample>,
    interactive: Option<bool>,
    time_limit: u64,
    memory_limit: u64,
    input: Value,
    output: Value,
}

pub(super) fn parse(data: &str, id: u64, index: &str) -> Result<Import> {
    let t: Task = serde_json::from_str(data).map_err(|_| "Invalid Competitive Companion JSON.")?;
    if !matches_url(&t.url, id, index) {
        return Err("This import belongs to another problem.");
    }
    if t.tests.is_empty() || t.tests.len() > 100 || t.name.trim().is_empty() {
        return Err("Expected 1–100 samples and a title.");
    }
    Ok(Import {
        companion: true,
        title: t.name,
        body: vec![Value::String(format!(
            "{} ms · {} MB",
            t.time_limit, t.memory_limit
        ))],
        tests: t.tests,
        batch: t.interactive == Some(false)
            && t.input["type"] == "stdin"
            && t.output["type"] == "stdout",
        incomplete: true,
        locale: None,
        identified: true,
    })
}

fn request(stream: &mut TcpStream) -> Option<String> {
    let deadline = Instant::now() + Duration::from_secs(3);
    let mut buf = Vec::new();
    let mut part = [0; 8192];
    let mut end = None;
    loop {
        stream
            .set_read_timeout(Some(deadline.checked_duration_since(Instant::now())?))
            .ok()?;
        let n = stream.read(&mut part).ok()?;
        if n == 0 {
            return None;
        }
        buf.extend_from_slice(&part[..n]);
        if end.is_none() {
            let mut headers = [httparse::EMPTY_HEADER; 48];
            let mut req = httparse::Request::new(&mut headers);
            if let httparse::Status::Complete(offset) = req.parse(&buf).ok()? {
                if req.method != Some("POST") || req.path != Some("/") || offset > 16384 {
                    return None;
                }
                let header = |name: &str| {
                    req.headers
                        .iter()
                        .find(|h| h.name.eq_ignore_ascii_case(name))
                        .and_then(|h| std::str::from_utf8(h.value).ok())
                };
                if !matches!(header("Host"), Some("localhost:27127" | "127.0.0.1:27127"))
                    || header("Content-Type")?.split(';').next()? != "application/json"
                    || header("Transfer-Encoding").is_some()
                    || header("Origin").is_some_and(|s| {
                        !s.starts_with("chrome-extension://") && !s.starts_with("moz-extension://")
                    })
                {
                    return None;
                }
                let len = header("Content-Length")?.parse::<usize>().ok()?;
                if len > MAX {
                    return None;
                }
                end = Some((offset, offset + len));
            } else if buf.len() > 16384 {
                return None;
            }
        }
        if let Some((offset, total)) = end
            && buf.len() >= total
        {
            return String::from_utf8(buf[offset..total].to_vec()).ok();
        }
    }
}

pub(super) fn receive(
    id: u64,
    index: &str,
    timeout: Duration,
    active: impl Fn() -> bool,
) -> Result<Import> {
    let listener =
        TcpListener::bind("127.0.0.1:27127").map_err(|_| "Local port 27127 is unavailable.")?;
    listener
        .set_nonblocking(true)
        .map_err(|_| "Receiver unavailable.")?;
    let start = Instant::now();
    while start.elapsed() < timeout && active() {
        match listener.accept() {
            Ok((mut stream, _)) => {
                let _ = stream.set_write_timeout(Some(Duration::from_secs(1)));
                let result = request(&mut stream)
                    .ok_or("Expected a local Companion POST.")
                    .and_then(|data| parse(&data, id, index));
                let status = if result.is_ok() {
                    "200 OK"
                } else {
                    "400 Bad Request"
                };
                let _ = write!(
                    stream,
                    "HTTP/1.1 {status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n"
                );
                return result;
            }
            Err(e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                std::thread::sleep(Duration::from_millis(100))
            }
            Err(_) => return Err("Receiver unavailable."),
        }
    }
    Err("Listening stopped. Try again when the problem is open.")
}

#[cfg(test)]
mod tests {
    use super::*;
    fn post(origin: &str) -> Option<String> {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let mut client = TcpStream::connect(listener.local_addr().unwrap()).unwrap();
        write!(client,"POST / HTTP/1.1\r\nHost: localhost:27127\r\nContent-Type: application/json\r\nOrigin: {origin}\r\nContent-Length: 2\r\n\r\n{{}}").unwrap();
        request(&mut listener.accept().unwrap().0)
    }
    #[test]
    fn only_extension_origins() {
        assert_eq!(post("chrome-extension://fixture").as_deref(), Some("{}"));
        assert!(post("https://example.org").is_none());
    }
}
