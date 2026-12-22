"""MPL-2.0. Offline admission and publication checks."""
import hashlib
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import linux_gate as gate
import linux_release as release


class LinuxBeta(unittest.TestCase):
    def setUp(self):
        self.version = "162.0.2"
        self.build = "20261222190619"
        self.tag = "v162.0.2-rosavio-linux-x64.123"
        self.mar = f"rosavio-linux-x64-{self.build}.complete.mar"
        self.feed = gate.BASE + gate.FEED + "/" + gate.XML
        self.base = gate.BASE + self.tag + "/"
        self.data = {gate.MOZ: {"LATEST_FIREFOX_VERSION": self.version},
                     gate.API + "actions/runs/123": dict(status="completed", conclusion="success",
                                                        head_repository=dict(full_name=gate.REPO)),
                     gate.API + "git/matching-refs/heads/" + gate.BETA_FEED: [],
                     gate.API + "git/matching-refs/tags/rosavio-beta-linux-x64-": []}
        h = "a"*128
        self.xml = (f'<updates><update appVersion="{self.version}" buildID="{self.build}">'
                    f'<patch type="complete" URL="{self.base+self.mar}" hashFunction="SHA512" '
                    f'hashValue="{h}" size="3"/></update></updates>')
        self.proof = dict(platform="linux-x64", passed=True, publicUpdateTestPassed=True,
                          desktopLaunchTestPassed=True, after=dict(name="Rosavio", buildID=self.build,
                          version=self.version, signatureDisabled=False, updateURL=self.feed))
        self.info = dict(file=self.mar, hashValue=h, buildID=self.build, appVersion=self.version,
                         signatureVerified=True, tamperNegativeTestPassed=True)

    def verify(self, prerelease=False, tamper=False):
        for tag, files in [(gate.FEED, {gate.XML: self.xml}), (self.tag, {
                self.mar:"mar", "Rosavio-Linux-x64.tar.xz":"tar", "release.json":json.dumps(self.info),
                "public-update-test.json": json.dumps(self.proof)})]:
            assets = []
            for name, value in files.items():
                url = gate.BASE + tag + "/" + name
                self.data[url] = value.encode()
                assets.append(dict(name=name, state="uploaded", size=len(value), browser_download_url=url,
                                   digest="sha256:" + hashlib.sha256(value.encode()).hexdigest()))
            self.data[gate.API+"releases/tags/"+tag] = dict(tag_name=tag, draft=False, published_at="2026",
                    prerelease=prerelease or tag == gate.FEED, assets=assets)
        if tamper:
            self.data[self.feed] += b" "
        def read(url):
            v = self.data[url]
            return v if isinstance(v, bytes) else json.dumps(v).encode()
        return gate.check(read)

    def test_public_stable(self):
        self.assertEqual(self.verify(), self.version)

    def test_block_incomplete(self):
        with self.assertRaises(ValueError):
            self.verify(prerelease=True)
        with self.assertRaises(ValueError):
            self.verify(tamper=True)
        self.proof["publicUpdateTestPassed"] = False
        with self.assertRaises(ValueError):
            self.verify()

    def test_isolation(self):
        self.xml = self.xml.replace(self.mar, "rosavio-beta-win64.mar")
        with self.assertRaises(ValueError):
            self.verify()

    def test_current_only(self):
        self.data[gate.MOZ]["LATEST_FIREFOX_VERSION"] = "163.0"
        with self.assertRaises(ValueError):
            self.verify()

    def test_no_duplicate(self):
        self.data[gate.API + "git/matching-refs/heads/" + gate.BETA_FEED] = ["exists"]
        with self.assertRaises(ValueError):
            self.verify()

    def test_publication(self):
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, GITHUB_SHA="a"*40, GITHUB_RUN_ID="1"):
            folder = Path(tmp)
            info = dict(buildID=self.build, version=self.version, commit="a"*40, run="1")
            (folder/release.DATA).write_text(json.dumps(info))
            (folder/release.ARCHIVE).write_bytes(b"archive")
            (folder/release.MAR).write_bytes(b"test")
            xml = release.xml(folder, info)
            self.assertIn("rosavio-beta-linux-x64-" + self.build, xml)
            self.assertNotIn("win64", xml)
            (folder/gate.BETA_XML).write_text(xml)
            (folder/release.TEST).write_text(json.dumps(release.evidence(folder, info)))
            (folder/release.ARCHIVE).write_bytes(b"changed")
            with patch.object(release,"check",return_value=self.version), patch.object(release,"gh") as gh:
                with self.assertRaises(ValueError):
                    release.publish(folder)
                gh.assert_not_called()


if __name__ == "__main__":
    unittest.main()
