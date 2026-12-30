"""Offline, synthetic XHTML subset. No network, asset loading or HTML rendering."""
from dataclasses import dataclass
import re
from xml.etree import ElementTree as ET


@dataclass(frozen=True)
class Block:
    kind: str
    parts: tuple


def block(node, depth=0):
    if depth > 24 or node.tag not in {
        "div", "p", "span", "b", "i", "ul", "li", "table", "tr", "td", "br",
        "img", "pre", "tex", "sub", "sup"
    }:
        raise ValueError("unsupported structure")
    if node.tag == "td" and ("colspan" in node.attrib or "rowspan" in node.attrib):
        raise ValueError("unhandled table span")
    if node.tag == "img":
        if len(node) or node.text:
            raise ValueError("invalid figure")
        name = node.get("src", "")
        if not re.fullmatch(r"[a-zA-Z0-9_-]+\.png", name) or not node.get("alt"):
            raise ValueError("unsupported figure")
        return Block("figure-reference", (name, node.get("alt")))
    parts = [node.text] if node.text else []
    for child in node:
        parts.append(block(child, depth + 1))
        if child.tail:
            parts.append(child.tail)
    return Block(node.tag, tuple(parts))


def sample(pre):
    if pre.tag != "pre":
        raise ValueError("missing pre")
    if len(pre) and all(line.tag == "div" for line in pre):
        if (pre.text or "").strip() or any((line.tail or "").strip() for line in pre):
            raise ValueError("mixed sample layout")
        return "".join(line_text(line) + "\n" for line in pre)
    return line_text(pre)


def line_text(node):
    if any(c.tag != "br" or len(c) or c.text for c in node):
        raise ValueError("unknown sample markup")
    return ((node.text or "") + "".join("\n" + (c.tail or "") for c in node)).replace("\r\n", "\n").replace("\r", "\n")


def import_fixture(stream):
    return extract(stream.read(262145).decode("utf-8"))


def extract(raw):
    if len(raw) > 262144 or "<!" in raw or "<?" in raw:
        raise ValueError("unsupported document")
    try:
        root = ET.fromstring(raw)
    except ET.ParseError:
        raise ValueError("malformed fixture") from None
    if root.tag != "div" or root.get("class") != "problem-statement":
        raise ValueError("official view required")
    result = {}
    if (root.text or "").strip():
        raise ValueError("unclassified text")
    for section in root:
        key = section.get("class")
        if section.tag != "div" or key in result or (section.tail or "").strip():
            raise ValueError("ambiguous section")
        if key in {"title", "time-limit", "memory-limit"}:
            if len(section) or not (section.text or "").strip():
                raise ValueError("invalid header")
            result[key] = section.text
        elif key in {"statement", "input-specification", "output-specification",
                     "interaction", "note"}:
            result[key] = block(section)
            if not result[key].parts:
                raise ValueError("empty section")
        elif key == "sample-test":
            if (section.text or "").strip() or not len(section) or len(section) % 2:
                raise ValueError("unpaired examples")
            values = []
            for i, pre in enumerate(section):
                if pre.get("class") != ("input", "output")[i % 2] or (pre.tail or "").strip():
                    raise ValueError("ambiguous sample")
                values.append(sample(pre))
            result[key] = list(zip(values[::2], values[1::2]))
        else:
            raise ValueError("unsupported section")
    required = {"title", "time-limit", "memory-limit", "statement"}
    if "interaction" not in result:
        required.update(("input-specification", "output-specification", "sample-test"))
    if not required <= result.keys():
        raise ValueError("incomplete document")
    if "interaction" in result and "sample-test" in result:
        result["transcript"] = result.pop("sample-test")
    return result
