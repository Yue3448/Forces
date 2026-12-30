from unittest import TestCase
from io import BytesIO
from reader import Block, extract, import_fixture

HEADER = """<div class="problem-statement">
<div class="title">Tiles</div>
<div class="time-limit">2 s</div><div class="memory-limit">64 MiB</div>
<div class="statement"><p>Count <tex>x^2</tex>.</p><p>До конца.</p></div>"""
BATCH = HEADER + """<div class="input-specification">Width</div>
<div class="output-specification">Area</div>
<div class="sample-test"><pre class="input"> 3<br/><br/>4&amp;5</pre>
<pre class="output">9&#13;&#10; </pre>
<pre class="input"><div>7</div>
<div></div><div>8</div></pre><pre class="output">49</pre></div>
<div class="note"><table><tr><td>cell</td></tr></table>
<img src="tiles.png" alt="tile grid"/></div></div>"""


class ReaderTests(TestCase):
    def test_rich_statement(self):
        result = import_fixture(BytesIO(BATCH.encode()))
        self.assertEqual([result[k] for k in ("title", "time-limit", "memory-limit",
                                              "input-specification", "output-specification")],
                         ["Tiles", "2 s", "64 MiB", Block("div", ("Width",)), Block("div", ("Area",))])
        self.assertEqual(result["statement"].parts, (
            Block("p", ("Count ", Block("tex", ("x^2",)), ".")), Block("p", ("До конца.",))))
        self.assertEqual(result["sample-test"], [(" 3\n\n4&5", "9\n "), ("7\n\n8\n", "49")])
        self.assertEqual(result["note"].parts[-1], Block("figure-reference", ("tiles.png", "tile grid")))
        self.assertEqual(result["note"].parts[0].kind, "table")

    def test_interactive(self):
        result = extract(HEADER + """<div class="interaction">Flush</div>
            <div class="sample-test"><pre class="input">?</pre><pre class="output">!</pre></div></div>""")
        self.assertEqual(result["transcript"], [("?", "!")])
        self.assertNotIn("sample-test", result)

    def test_fallback(self):
        for raw in ["<html>challenge</html>", BATCH[:-2], BATCH.replace("note", "unknown"),
                    BATCH.replace("cell", "<script/>"), BATCH.replace("tiles.png", "https://invalid/"),
                    BATCH.replace('<pre class="output">49</pre>', '')]:
            with self.assertRaises(ValueError):
                extract(raw)
