import runpy
import unittest
from pathlib import Path

scripts = Path(__file__).resolve().parents[1] / "scripts"
transform = runpy.run_path(str(scripts / "rosavio_mobile_card.py"))["classic_menu_text"]


class MenuTests(unittest.TestCase):
    def test_scoped_view_label(self):
        src = ("menu-tools-firefox-view =\n  .label = { -firefoxview-brand-name }\n"
               "  .accesskey = F\nother = Firefox\n")
        for code, label in [('cs', 'Přehled Rosavio'), ('pl', 'Przegląd Rosavio'), ('en-US', 'Rosavio View')]:
            out = transform('firefoxView.ftl', src, code)
            self.assertEqual(out, src.replace('{ -firefoxview-brand-name }', label))
            self.assertEqual(transform('firefoxView.ftl', out, code), out)
        self.assertEqual(transform('firefoxView.ftl', src, 'de'), src)

    def test_bookmark_template_only(self):
        text = 'default-bookmarks-firefox-heading = Mozilla Firefox\nother = Mozilla Firefox'
        self.assertEqual(transform('default-bookmarks.ftl', text, 'en-US'),
                         text.replace('Mozilla Firefox', 'Rosavio', 1))
        self.assertEqual(transform('personal.ftl', text, 'en-US'), text)

    def test_changed_upstream(self):
        with self.assertRaises(ValueError):
            transform('firefoxView.ftl', 'new-key = View', 'en-US')
