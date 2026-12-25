"""MPL-2.0. Local channel and publication tests without network or credentials."""
import json
import subprocess
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import xml.etree.ElementTree as ET

import prepare
import release


class BetaTests(unittest.TestCase):
    def test_local_assistant(self):
        subprocess.run(["node", "--test", "test_assistant_start.cjs",
                        "test_assistant_transport.cjs", "test_assistant_quality.cjs"],
                       cwd=Path(__file__).resolve().parent, check=True, timeout=90)

    def test_branding_preserves_language_keys(self):
        for suffix, sample in [
            (".ftl", "about-telemetry-show-in-Firefox-json-viewer = Firefox"),
            (".ftl", "    .title = Firefox"),
            (".properties", "Firefox.setting=Firefox"),
            (".dtd", '<!ENTITY Firefox.title "Firefox">'),
        ]:
            base = prepare.brand_text(sample, suffix, "Rosavio")
            updated = prepare.brand_text(base, suffix, "Rosavio Beta")
            self.assertEqual(updated, "Rosavio Beta".join(sample.rsplit("Firefox", 1)))
            self.assertEqual(prepare.brand_text(updated, suffix, "Rosavio Beta"), updated)
        for sample in ["# Rosavio", "name = { Rosavio }", "    [Rosavio] ok", 'url = <a data-l10n-name="Rosavio">ok</a>']:
            self.assertEqual(prepare.brand_text(sample, ".ftl", "Rosavio Beta"), sample)

    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.out = Path(temp.name)
        self.build = "20261222090807"
        self.sha = "a" * 40
        (self.out / release.MAR).write_bytes(b"test package")
        (self.out / release.SETUP).write_bytes(b"test setup")
        (self.out / "upstream.json").write_text("{}")
        self.feed = release.generate(self.out, self.build, "162.0.2")
        (self.out / release.XML).write_text(self.feed)
        self.proof(None)

    def proof(self, old):
        (self.out / "tested.json").write_text(json.dumps(
            {"from": old, "to": self.build, "commit": self.sha}))

    def test_isolation(self):
        self.assertNotIn("latest", prepare.FEED)
        self.assertTrue(prepare.FEED.endswith("/" + release.BRANCH + "/" + release.XML))
        self.assertIn(prepare.FEED, (prepare.ROOT / "docs/beta/download.js").read_text(encoding="utf-8"))
        self.assertIn(prepare.FEED, (prepare.ROOT / "beta/check.cjs").read_text(encoding="utf-8"))
        update = ET.fromstring(self.feed).find("update")
        self.assertEqual(update.get("buildID"), self.build)
        self.assertEqual(update.find("patch").get("URL"), release.BASE +
                         "rosavio-beta-win64-" + self.build + "/" + release.MAR)
        self.assertEqual(len(update.find("patch").get("hashValue")), 128)
        with self.assertRaises(ValueError):
            release.generate(self.out, "latest", "162.0")

    def test_closed_on_changed_overlay(self):
        config = self.out / "mozconfig"
        config.write_text("unchanged")
        with self.assertRaises(ValueError):
            prepare.change(config, "rosavio-release", "rosavio-beta", 3)
        self.assertEqual(config.read_text(), "unchanged")

    def test_setup_scope(self):
        setup = (prepare.ROOT / "beta/setup.nsi").read_text(encoding="utf-8")
        self.assertIn(r"$LOCALAPPDATA\Programs\Rosavio Beta", setup)
        self.assertIn("RequestExecutionLevel user", setup)
        for forbidden in ("HKLM", "HKCR", "SetDefaultBrowser", "RMDir /r", "FileAssociation"):
            self.assertNotIn(forbidden, setup)

    def simulate(self, old=None, corrupt=False):
        writes = []
        def api(path, data=None, method=None):
            if path == "git/ref/heads/beta/windows":
                return {"object": {"sha": self.sha}}
            writes.append((path, data))
            return {"sha": self.sha}

        def assets(build):
            return {} if corrupt else {file.name: "sha256:" + release.digest(file)
                for file in self.out.iterdir() if file.name != "tested.json"}

        with patch.dict("os.environ", GITHUB_SHA=self.sha), patch.object(release, "gh") as gh, \
                patch.object(release, "api", side_effect=api), patch.object(release, "assets", side_effect=assets), \
                patch.object(release, "previous", side_effect=[old, {"id": self.build}]):
            self.writes = writes
            self.gh = gh
            release.publish(self.out)

    def test_first_publication(self):
        self.simulate()
        self.assertIn("--prerelease", self.gh.call_args.args)
        self.assertIn("--latest=false", self.gh.call_args.args)
        self.assertEqual(self.writes[-1][1]["ref"], "refs/heads/rosavio-beta-feed")
        self.assertEqual(self.writes[-2][1]["parents"], [])

    def test_only_advance_from_tested_build(self):
        old = {"head": "b" * 40, "id": "20261221090807", "version": "162.0.1"}
        with self.assertRaises(ValueError):
            self.simulate(old)
        self.gh.assert_not_called()
        self.proof(old)
        self.simulate(old)
        self.assertEqual(self.writes[-1], ("git/refs/heads/rosavio-beta-feed", {"sha": self.sha, "force": False}))
        self.assertEqual(self.writes[-2][1]["parents"], [old["head"]])
        old["version"] = "163.0"
        self.proof(old)
        with self.assertRaises(ValueError):
            self.simulate(old)
        self.gh.assert_not_called()

    def test_no_feed_on_bad_upload(self):
        with self.assertRaises(ValueError):
            self.simulate(corrupt=True)
        self.assertEqual(self.writes, [])

    def test_refuse_altered_mar(self):
        (self.out / release.MAR).write_bytes(b"other")
        with self.assertRaises(ValueError):
            self.simulate()
        self.gh.assert_not_called()


if __name__ == "__main__":
    unittest.main()
