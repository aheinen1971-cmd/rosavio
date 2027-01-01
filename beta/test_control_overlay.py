"""SPDX-License-Identifier: MPL-2.0. Exercise the real staging scripts without a build."""
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unittest

import prepare
from control.install import install


class ControlOverlay(unittest.TestCase):
    def test_menu_identity(self):
        for locale, name, original, expected in [
            ("fi", "brandings.ftl", "-firefoxview-brand-name = Firefox-näkymä", "-firefoxview-brand-name = Rosavio Beta -näkymä"),
            ("en-US", "default-bookmarks.ftl", "default-bookmarks-firefox-heading = Rosavio", "default-bookmarks-firefox-heading = Rosavio Beta"),
        ]:
            self.assertEqual(prepare.menu_identity(original, name, locale), expected)
            self.assertEqual(prepare.menu_identity(expected, name, locale), expected)
            self.assertEqual(prepare.menu_identity(original, name, "de"), original)
            self.assertEqual(prepare.menu_identity(original, "other.ftl", locale), original)

    def test_beta_about(self):
        root = Path(__file__).resolve().parents[1]
        js = prepare.modern_about("js", (root/"scripts/rosavio-about.js").read_text(encoding="utf-8"))
        css = prepare.modern_about("css", (root/"scripts/rosavio-about.css").read_text(encoding="utf-8"))
        self.assertIn("chrome://browser/content/beta-bloom.webp", css)
        self.assertEqual((root/"docs/beta/blue-bloom.webp").read_bytes()[8:12], b"WEBP")
        self.assertIn("forced-colors", css)
        self.assertIn("Intl.NumberFormat", js)
        self.assertIn('percent.textContent = ""', js)
        self.assertIn("updater.removeListener(render)", js)
        self.assertIn("gAppUpdater.checkForUpdates()", js)
        with self.assertRaises(ValueError):
            prepare.modern_about("js", "no progress anchor")

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        src = Path(tmp.name)
        self.browser = src / "browser"
        anchors = {
            "actors/moz.build": 'FINAL_TARGET_FILES.actors += ["RosavioWorkspaceChild.sys.mjs"]',
            "base/jar.mn": "browser.jar:",
            "components/DesktopActorRegistry.sys.mjs": "let JSWINDOWACTORS = {",
            "components/about/AboutRedirector.cpp": "static const RedirEntry kRedirMap[] = {",
            "components/about/components.conf": "pages = [",
            "base/content/browser.xhtml": (
                '<link rel="stylesheet" href="chrome://browser/skin/" />\n'
                '<script src="chrome://browser/content/rosavio-tools-menu.js"></script>'),
            "base/content/browser-sets.inc.xhtml": (
                '<commandset id="mainCommandSet">\n<keyset id="mainKeyset">'),
            "base/content/browser-menubar.inc.xhtml": '<menupopup id="menu_ToolsPopup">',
            "base/content/appmenu-viewcache.inc.xhtml": (
                '<toolbarbutton id="appMenu-rosavio-home" class="subviewbutton" label="Meine Startseite"/>'),
        }
        for name, anchor in anchors.items():
            path = self.browser / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(anchor + "\n", encoding="utf-8")
        subprocess.run([sys.executable, prepare.ROOT / "scripts/prepare-actions.py", src], check=True)

    def read(self, path):
        return (self.browser / path).read_text(encoding="utf-8")

    def check_slots(self, count):
        numbers = list(map(str, range(1, count + 1)))
        keys = self.read("base/content/browser-sets.inc.xhtml")
        menus = self.read("base/content/browser-menubar.inc.xhtml")
        self.assertEqual(re.findall(r'<command id="cmd_rosavioAction(\d+)" disabled="true"/>', keys), numbers)
        self.assertEqual(re.findall(r'<key id="key_rosavioAction(\d+)" command="cmd_rosavioAction\1"/>', keys), numbers)
        self.assertEqual(re.findall(
            r'<menuitem id="menu_rosavioAction(\d+)" label="Rosavio \1" '
            r'key="key_rosavioAction\1" command="cmd_rosavioAction\1"/>', menus), numbers)

    def test_only_beta_expands_the_shortcuts_and_loads_the_control_center(self):
        self.check_slots(8)
        self.assertNotIn("rosavio-control", self.read("base/jar.mn"))
        engine = "actors/RosavioActionEngine.sys.mjs"
        self.assertIn("export const Control = null;", self.read(engine))
        install(self.browser, prepare.change)
        subprocess.run(["node", str(Path(__file__).parent / "control/check-menu.cjs"),
                        str(self.browser / "base/content/rosavio-control-host.js")], check=True)
        self.check_slots(32)
        self.assertIn("resource:///actors/RosavioControl.sys.mjs", self.read(engine))
        self.assertEqual(self.read("actors/moz.build").count("RosavioControl.sys.mjs"), 1)
        self.assertIn('matches: ["about:rosavio-actions", "about:rosavio-control"]',
                      self.read("components/DesktopActorRegistry.sys.mjs"))
        redirects = self.read("components/about/AboutRedirector.cpp")
        self.assertIn('{"rosavio-status", "chrome://browser/content/rvhub-index.html"', redirects)
        self.assertIn("'rosavio-status',", self.read("components/about/components.conf"))
        self.assertIn('matches: ["about:rosavio-status"]', self.read("components/DesktopActorRegistry.sys.mjs"))
        html = self.read("base/content/rvhub-index.html")
        for name in re.findall(r'chrome://browser/content/(rvhub-[a-z.-]+)',html):
            self.assertIn('content/browser/'+name+' ', self.read('base/jar.mn'))
            self.assertTrue((self.browser / "base/content" / name).is_file())
        self.assertIn("script-src chrome:", html)
        self.assertEqual(redirects.count("nsIAboutModule::URI_MUST_LOAD_IN_CHILD"), 3)
        self.assertEqual(redirects.count("nsIAboutModule::URI_SAFE_FOR_UNTRUSTED_CONTENT"), 3)
        jar = self.read("base/jar.mn")
        for suffix in (".js", ".css", "-host.js", "-bar.css"):
            name = "rosavio-control" + suffix
            self.assertEqual(jar.count("content/browser/" + name + " "), 1)
            self.assertTrue((self.browser / "base/content" / name).is_file())
        self.assertIn("content/browser/beta-plus.js",jar)
        self.assertNotIn("/*PLUS_WORDS*/",self.read("base/content/beta-plus.js"))
        self.assertIn("RosavioPlusChild.sys.mjs",self.read("components/DesktopActorRegistry.sys.mjs"))
        self.assertIn("RosavioPlusParent.sys.mjs",self.read("actors/moz.build"))
        self.assertIn("content/browser/beta-library.js",jar)
        self.assertEqual(self.read("base/content/browser.xhtml").count("chrome://browser/content/beta-library.js"),1)
        self.assertIn("rosavio-beta-library-menu",self.read("base/content/beta-library.js"))
        html = self.read("base/content/rosavio-actions.html")
        self.assertLess(html.index("rosavio-control.js"), html.index("rosavio-actions.js"))
        self.assertEqual(html.count('id="placement"'), 1)

    def test_incomplete_firefox_keyset_stops_preparation(self):
        path = self.browser / "base/content/browser-sets.inc.xhtml"
        prepare.change(path, 'id="key_rosavioAction8"', 'id="unknown"')
        with self.assertRaisesRegex(ValueError, "key_rosavioAction8"):
            install(self.browser, prepare.change)

    def test_assistant_start(self):
        subprocess.run(["node", str(Path(__file__).with_name("test_assistant_start.cjs"))], check=True, timeout=15)
