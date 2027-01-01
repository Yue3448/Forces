import unittest
from unittest.mock import Mock

from clipboard_math import LIMIT, Markers, decode, inspect


class ClipboardMath(unittest.TestCase):
    def test_decoding_preserves_source(self):
        for codec in ("utf-8", "utf-16-le", "utf-16-be"):
            source = "\ufeffaᵢ ≤ 10⁹\r\n\0"
            self.assertEqual(decode(source.encode(codec))[1], source)
        for raw in (None, b"\xff", b"\xff\xfe\xff", b"x" * (LIMIT + 1)):
            self.assertEqual(decode(raw)[1], "")

    def test_structural_markers(self):
        parser = Markers()
        parser.feed('<mjx-container aria-label="a_i"><math><msub></msub>'
                    '<annotation encoding="application/x-tex">a_i</annotation></math>'
                    '<span style="vertical-align:sub" aria-hidden="true">i</span>'
                    '<script type="math/tex">a_i</script></mjx-container>'
                    '<!-- <sup>not markup</sup> -->')
        self.assertEqual(set(parser.counts), {"MathJax", "aria-label", "math", "msub",
                         "annotation", "TeX annotation", "CSS vertical-align",
                         "aria-hidden", "math/tex"})

    def test_read_only_supported_formats(self):
        board = Mock()
        offered = ["UTF8_STRING", "text/plain", "text/html", "image/png", "private"]
        targets = [Mock(**{"name.return_value": name}) for name in offered]
        board.wait_for_targets.return_value = True, targets
        payload = {"UTF8_STRING": "109", "text/plain": "109\r\n", "text/html": "10<sup>9</sup>"}
        def read(target):
            data = payload[target].encode()
            return Mock(**{"get_length.return_value": len(data), "get_data.return_value": data})
        board.wait_for_contents.side_effect = read
        report, views = inspect(board, lambda name, _: name)
        self.assertIn("sup  × 1", report)
        self.assertEqual(views, payload)
        self.assertIn("отличаются", report)
        board.wait_for_targets.return_value = False, []
        self.assertEqual(inspect(board, None)[1], {})
