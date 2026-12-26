# SPDX-License-Identifier: MPL-2.0
from pathlib import Path
import runpy
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
compare = runpy.run_path(str(ROOT / "beta/control/comparison.py"))


class Comparison(unittest.TestCase):
    def test_updates_rose(self):
        install = runpy.run_path(str(ROOT / "beta/prepare.py"))["updates_rose"]
        with tempfile.TemporaryDirectory() as folder:
            temp = Path(folder)
            page = temp / "rosavio-details.html"
            shutil.copy(ROOT / "scripts/rosavio-pages" / page.name, page)
            install(temp)
            html = page.read_text(encoding="utf-8")
            self.assertEqual(html.count('class="updates-bloom"'), 1)
            self.assertIn("img-src chrome://browser/content/beta-bloom.webp;", html)
            self.assertIn("connect-src 'none'", html)
            css = (temp / "rosavio-details.css").read_text(encoding="utf-8")
            self.assertIn('#updates-link[aria-current="page"]', css)
            self.assertIn("prefers-reduced-motion", css)
            with self.assertRaises(ValueError):
                install(temp)

    def test_build(self):
        with tempfile.TemporaryDirectory() as folder:
            temp = Path(folder)
            for ext in ("js","css"):
                shutil.copy(ROOT / "scripts/rosavio-pages" / ("rosavio-details."+ext), temp)
            compare["install"](temp)
            js = temp / "rosavio-details.js"
            subprocess.run(["node","--check",str(js)],check=True)
            source = js.read_text(encoding="utf-8")
            self.assertEqual(source.count("panel.id = 'beta-comparison'"),1)
            self.assertLess(source.index("content.append(headline)"),source.index("panel.id = 'beta-comparison'"))
            self.assertNotIn("/*DATA*/",source)
            with self.assertRaises(ValueError):
                compare["install"](temp)

    def test_locales(self):
        data = compare["data"]()
        self.assertEqual(len(data),20)
        for locale,(heading,hint,rows,more) in data.items():
            self.assertTrue(heading and hint)
            self.assertEqual(len(rows),6)
            self.assertEqual(len(more),12)
            self.assertEqual(more[6],"uBlock Origin")
            self.assertEqual(len(set(more[-5:])),5)
            for row in rows:
                self.assertEqual(len(row),3)
                for text in row:
                    self.assertTrue(text.strip())
                    self.assertNotRegex(text,r"[{}<>]")
            self.assertIn("about:processes",rows[3][1])
            self.assertIn("HLS",rows[5][2])

    def test_limits_follow_code(self):
        with tempfile.TemporaryDirectory() as folder:
            temp = Path(folder)
            for name in ("beta/control","scripts/rosavio-pages","media"):
                shutil.copytree(ROOT/name,temp/name)
            shutil.copy(ROOT/"scripts/requested-languages.json",temp/"scripts")
            engine = temp/"scripts/rosavio-pages/RosavioActionEngine.sys.mjs"
            current = compare["data"](temp)["de"][2][0][2]
            import re
            engine.write_text(re.sub(r"SLOTS = Control \? \d+", "SLOTS = Control ? 99",engine.read_text(encoding="utf-8")),encoding="utf-8")
            changed = compare["data"](temp)["de"][2][0][2]
            self.assertNotEqual(current,changed)
            self.assertIn("99",changed)
            (temp/"media/beta-history.js").write_text("")
            with self.assertRaises(ValueError):
                compare["data"](temp)
