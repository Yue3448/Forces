"""Read-only local GTK clipboard inspector. Run with python experiments/clipboard_math.py."""
from collections import Counter
from html.parser import HTMLParser
import re

LIMIT = 1024 * 1024
FORMATS = ("text/plain", "text/plain;charset=utf-8", "UTF8_STRING", "text/html")


class Markers(HTMLParser):
    """Count surviving source markers without evaluating markup or CSS."""

    def __init__(self):
        super().__init__()
        self.counts = Counter()

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if tag in {"math", "msub", "msup", "msubsup", "mfrac", "mrow", "mo",
                   "semantics", "annotation", "sub", "sup", "svg"}:
            self.counts[tag] += 1
        if tag == "annotation" and "tex" in (attributes.get("encoding") or "").lower():
            self.counts["TeX annotation"] += 1
        if tag == "script" and (attributes.get("type") or "").lower().startswith("math/tex"):
            self.counts["math/tex"] += 1
        classes = (attributes.get("class") or "").lower().split()
        if tag.startswith("mjx-") or any(c.startswith(("mathjax", "mjx-")) for c in classes):
            self.counts["MathJax"] += 1
        if any(c.startswith("katex") for c in classes):
            self.counts["KaTeX"] += 1
        for key in ("aria-label", "aria-hidden", "alttext", "data-tex", "data-mathml"):
            if key in attributes:
                self.counts[key] += 1
        for key in re.findall(r"(?:^|;)\s*(vertical-align|top|bottom|transform|position)\s*:",
                              (attributes.get("style") or "").lower()):
            self.counts["CSS " + key] += 1


def decode(raw):
    """Keep whitespace and transport terminators visible in the escaped view."""
    if raw is None:
        return "недоступно", ""
    if len(raw) > LIMIT:
        return "больше 1 МиБ", ""
    encoding = "utf-8"
    for bom, name in ((b"\xff\xfe", "utf-16-le"), (b"\xfe\xff", "utf-16-be"),
                      (b"\xef\xbb\xbf", "utf-8-sig")):
        if raw.startswith(bom):
            encoding = name
            break
    try:
        # Keep the BOM as U+FEFF in the diagnostic output.
        value = raw.decode("utf-8" if encoding == "utf-8-sig" else encoding)
    except UnicodeError:
        return f"{len(raw)} Б · ошибка декодирования {encoding}", ""
    return f"{len(raw)} Б · {encoding}", value


def inspect(board, atom):
    ok, targets = board.wait_for_targets()
    names = [target.name() for target in targets] if ok else []
    report = ["Доступные форматы", ", ".join(names) or "нет данных", ""]
    views = {}
    for mime in FORMATS:
        target = next((name for name in names if name.lower() == mime.lower()), None)
        if not target:
            report.append(mime + " · отсутствует")
            continue
        data = board.wait_for_contents(atom(target, False))
        if data is not None and data.get_length() > LIMIT:
            report.append(target + " · больше 1 МиБ")
            continue
        status, value = decode(data.get_data() if data is not None else None)
        report.append(target + " · " + status)
        views[mime] = value
        if mime == "text/html" and value:
            parser = Markers()
            try:
                parser.feed(value)
                parser.close()
            except (ValueError, AssertionError, RecursionError):
                report.append("Разбор HTML неполный.")
            report.extend(["", "Маркеры в HTML (число элементов)"])
            report.extend(f"{k}  × {v}" for k, v in parser.counts.items())
            if not parser.counts:
                report.append("Известных маркеров нет.")
    if len({views[k] for k in FORMATS[:3] if k in views}) > 1:
        report.append("\nТекстовые форматы отличаются. Сравните вкладки, включая переносы строк.")
    report.extend(["", "Маркеры не подтверждают смысл формулы. Сверьте исходные данные."])
    return "\n".join(report), views


def main():
    import gi
    gi.require_version("Gtk", "3.0")
    gi.require_version("Gdk", "3.0")
    from gi.repository import Gdk, Gtk

    window = Gtk.Window(title="Forces · Диагностика буфера обмена")
    window.set_default_size(900, 600)
    window.connect("destroy", Gtk.main_quit)
    outer = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=12, margin=16)
    window.add(outer)
    outer.pack_start(Gtk.Label(
        label="Скопируйте формулу в браузере. Выберите его вкладку и нажмите «Прочитать буфер».\n"
              "Вкладки служат для сравнения. Данные не сохраняются. Копируйте только публичный текст.",
        xalign=0, wrap=True), False, False, 0)
    tabs = Gtk.Notebook()
    outer.pack_start(tabs, True, True, 0)
    board = Gtk.Clipboard.get(Gdk.SELECTION_CLIPBOARD)

    def add_slot(browser):
        box = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=10, margin=12)
        tabs.append_page(box, Gtk.Label(label=browser))
        bar = Gtk.Box(spacing=10)
        box.pack_start(bar, False, False, 0)
        read = Gtk.Button(label="Прочитать буфер")
        clear = Gtk.Button(label="Очистить вкладку")
        escaped = Gtk.CheckButton(label="Показать Unicode и переносы как \\u…")
        for control in (read, clear, escaped):
            bar.pack_start(control, False, False, 0)
        pages = Gtk.Notebook()
        box.pack_start(pages, True, True, 0)
        buffers = {}
        for name in ("Обзор", *FORMATS):
            view = Gtk.TextView(editable=False, monospace=True, wrap_mode=Gtk.WrapMode.CHAR,
                                left_margin=12, right_margin=12, top_margin=12)
            scroll = Gtk.ScrolledWindow()
            scroll.add(view)
            pages.append_page(scroll, Gtk.Label(label=name))
            buffers[name] = view.get_buffer()
        values = {}

        def draw(*_):
            for mime in FORMATS:
                raw = values.get(mime, "")
                shown = ascii(raw) if escaped.get_active() else raw.replace("\0", "␀")
                buffers[mime].set_text(shown)

        def refresh(button):
            values.clear()
            draw()
            buffers["Обзор"].set_text("")
            pages.set_current_page(0)
            if button is clear:
                return
            # GTK's synchronous reads can dispatch nested events.
            tabs.set_sensitive(False)
            try:
                report, payloads = inspect(board, Gdk.Atom.intern)
                values.update(payloads)
                buffers["Обзор"].set_text(report)
                draw()
            finally:
                tabs.set_sensitive(True)

        read.connect("clicked", refresh)
        clear.connect("clicked", refresh)
        escaped.connect("toggled", draw)

    for browser in ("Firefox", "Chromium"):
        add_slot(browser)
    window.show_all()
    Gtk.main()


if __name__ == "__main__":
    main()
