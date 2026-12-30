use super::*;
use base64::{Engine, engine::general_purpose::STANDARD};
use dom_query::{Document, NodeRef};
use serde_json::json;

fn tag(n: &NodeRef) -> String {
    n.node_name().unwrap_or_default().to_string()
}

fn sample(n: &NodeRef) -> Result<String> {
    let mut result = String::new();
    let wrapped = n.children().iter().any(|c| tag(c) == "div");
    for c in n.children() {
        if c.is_comment() {
            continue;
        }
        if wrapped {
            if c.is_text() && c.text().trim().is_empty() {
                continue;
            }
            if tag(&c) != "div" || c.children().iter().any(|x| tag(x) == "div") {
                return Err("Ambiguous sample lines.");
            }
            let line = sample(&c)?;
            if line != "\n" {
                result.push_str(&line)
            }
            result.push('\n');
        } else if c.is_text() {
            result.push_str(&c.text())
        } else if tag(&c) == "br" {
            result.push('\n')
        } else {
            return Err("Unsupported sample markup.");
        }
    }
    Ok(result)
}

fn png(src: &str) -> bool {
    let Some(data) = src
        .strip_prefix("data:image/png;base64,")
        .and_then(|s| STANDARD.decode(s).ok())
    else {
        return false;
    };
    data.starts_with(b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR")
        && data.len() >= 24
        && [16, 20]
            .iter()
            .all(|i| u32::from_be_bytes(data[*i..*i + 4].try_into().unwrap()) <= 2048)
}

fn block(n: &NodeRef, depth: usize, incomplete: &mut bool) -> Result<Value> {
    if depth > 32 {
        return Err("Statement nesting too deep.");
    }
    if n.is_text() {
        return Ok(Value::String(n.text().to_string()));
    }
    let name = tag(n);
    if name == "script" && n.attr("type").is_some_and(|s| s.starts_with("math/tex")) {
        return Ok(json!({"math":n.text().to_string()}));
    }
    if n.has_class("MathJax")
        || n.has_class("MathJax_Preview")
        || n.has_class("MathJax_Display")
        || name == "mjx-container"
    {
        *incomplete = true;
        return Ok(Value::Null);
    }
    if name == "img" {
        let alt = n.attr("alt").unwrap_or_default().to_string();
        if let Some(src) = n.attr("src")
            && png(&src)
        {
            return Ok(json!({"image":src.to_string(),"alt":alt}));
        }
        *incomplete = true;
        return Ok(Value::String(format!("[Image unavailable: {alt}]")));
    }
    let kind = match name.as_str() {
        "script" | "style" | "iframe" | "form" | "object" | "svg" | "button" | "template"
        | "embed" | "link" | "audio" | "video" => {
            *incomplete = true;
            return Ok(Value::Null);
        }
        "div" if n.has_class("section-title") || n.has_class("title") => "h3",
        "div" | "span" | "p" | "pre" | "br" | "sup" | "sub" | "b" | "strong" | "em" | "i"
        | "ul" | "ol" | "li" | "table" | "thead" | "tbody" | "tr" | "th" | "td" | "code" | "u"
        | "hr" | "s" => name.as_str(),
        _ => {
            *incomplete = true;
            "span"
        }
    };
    let mut children = vec![];
    for child in n.children() {
        if !child.is_comment() {
            children.push(block(&child, depth + 1, incomplete)?)
        }
    }
    let span = |key| {
        n.attr(key)
            .and_then(|s| s.parse::<u8>().ok())
            .filter(|v| *v > 0)
    };
    let mut value = json!({"tag":kind,"children":children});
    if matches!(kind, "td" | "th") {
        value["colSpan"] = json!(span("colspan"));
        value["rowSpan"] = json!(span("rowspan"));
    }
    Ok(value)
}

pub(super) fn parse(data: &str, id: u64, index: &str) -> Result<Import> {
    if data.matches('<').count() > 24000 {
        return Err("Too many HTML elements.");
    }
    let doc = Document::from(data);
    let root = doc.select(".problem-statement");
    if root.length() != 1 || root.select(".header .title").length() != 1 {
        return Err("Expected one HTML problem statement with a title.");
    }
    let canonical = doc.select("link[rel=canonical]").attr("href");
    if canonical
        .as_ref()
        .is_some_and(|url| !matches_url(url, id, index))
    {
        return Err("The file identifies another problem.");
    }
    let title = root.select(".header .title").text().trim().to_owned();
    if title.is_empty()
        || title.split_once(". ").is_some_and(|(prefix, _)| {
            prefix.len() <= 3
                && prefix.bytes().all(|b| b.is_ascii_alphanumeric())
                && prefix != index
        })
    {
        return Err("Check the problem index in the file.");
    }
    let locale = doc
        .select("html")
        .attr("lang")
        .map(|s| s.to_lowercase())
        .filter(|s| matches!(s.as_str(), "ru" | "en"));
    if root.select("img").length() > 20
        || data.matches("$$$").count() > 1000
        || root.select("script").length() > 500
    {
        return Err("Too many images or formulas.");
    }
    let mut tests = vec![];
    for group in root.select(".sample-test").iter() {
        let pairs = group.select(".input pre, .output pre");
        if pairs.length() == 0
            || pairs.length() % 2 != 0
            || pairs.length() != group.select(".input, .output").length()
        {
            return Err("Unpaired examples.");
        }
        for pair in pairs.nodes().as_chunks::<2>().0 {
            if !pair[0].parent().is_some_and(|p| p.has_class("input"))
                || !pair[1].parent().is_some_and(|p| p.has_class("output"))
            {
                return Err("Ambiguous example order.");
            }
            tests.push(Sample {
                input: sample(&pair[0])?,
                output: sample(&pair[1])?,
            });
        }
    }
    if tests.len() > 100 {
        return Err("Too many samples.");
    }
    let standard = |selector: &str, en: &str, ru: &str| {
        let text = root.select(selector).text().to_lowercase();
        text.trim_end().ends_with(en) || text.trim_end().ends_with(ru)
    };
    let batch = root.select(".interaction, .interactive").length() == 0
        && standard(".input-file", "standard input", "стандартный ввод")
        && standard(".output-file", "standard output", "стандартный вывод");
    let mut incomplete = root.select(".header .time-limit").is_empty()
        || root.select(".header .memory-limit").is_empty();
    let mut body = vec![];
    for n in root.nodes()[0].children() {
        if n.is_comment() {
            continue;
        }
        if n.has_class("sample-tests") || n.has_class("sample-test") {
            if body.iter().any(|v: &Value| v.get("samples").is_some()) || tests.is_empty() {
                return Err("Unsupported sample sections.");
            }
            body.push(json!({"samples":true}))
        } else {
            body.push(block(&n, 0, &mut incomplete)?)
        }
    }
    if !tests.is_empty() && !body.iter().any(|v| v.get("samples").is_some()) {
        return Err("Unsupported sample layout.");
    }
    Ok(Import {
        companion: false,
        title,
        body,
        tests,
        batch,
        incomplete,
        locale,
        identified: canonical.is_some(),
    })
}
