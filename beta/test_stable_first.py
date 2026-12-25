"""MPL-2.0. No network, secrets or real sleeps."""
import json
import unittest
from unittest.mock import patch
import urllib.error
import stable_first
from stable_first import DOWNLOAD, LATEST, MOZILLA, WINDOWS_FEED, admit, check


class StableFirst(unittest.TestCase):
    def test_transient_http_error(self):
        def error(n):
            return urllib.error.HTTPError(LATEST, n, "test", {}, None)
        with patch("stable_first.time.sleep") as sleep, patch("stable_first._read",
                side_effect=[error(503), b"ok", error(404)]):
            self.assertEqual(stable_first.read(LATEST), b"ok")
            with self.assertRaises(urllib.error.HTTPError):
                stable_first.read(LATEST)
            sleep.assert_called_once_with(5)

    def test_limit(self):
        with patch("stable_first.time.sleep"), patch("stable_first._read", side_effect=TimeoutError) as get:
            with self.assertRaises(TimeoutError):
                stable_first.read(LATEST)
            self.assertEqual(get.call_count, 4)

    def setUp(self):
        self.version = "162.0.2"
        tag = "v162.0.2-rosavio.123"
        self.base = DOWNLOAD + tag + "/"
        build = "20261222040506"
        mar = "rosavio-162.0.2-" + build + "-de.complete.mar"
        names = [WINDOWS_FEED, "Rosavio-Setup-Deutsch.exe", "public-update-test.json",
                 "public-video-finder-test.json", mar]
        self.release = dict(tag_name=tag, published_at="2026-12-22T05:33:00Z", draft=False,
                            prerelease=False, assets=[dict(name=n, state="uploaded", size=542,
                            browser_download_url=self.base+n) for n in names])
        self.report = dict(passed=True, signatureVerificationDisabled=False,
                           after=dict(version=self.version, buildID=build))
        self.feed = (f'<updates><update appVersion="{self.version}" buildID="{build}">'
                     f'<patch type="complete" URL="{self.base + mar}" size="542" '
                     f'hashFunction="sha512" hashValue="{"a"*128}"/></update></updates>')

    def read(self, url):
        return {MOZILLA: json.dumps(dict(LATEST_FIREFOX_VERSION=self.version)),
                LATEST: json.dumps(self.release),
                self.base + WINDOWS_FEED: self.feed,
                self.base + "public-update-test.json": json.dumps(self.report)}[url]

    def test_exact_published_version(self):
        self.assertTrue(check("162.0.2", self.read))

    def test_mozilla_changed_after_admission(self):
        self.assertFalse(check("162.0.1", self.read))
        self.version = "162.0.3"
        self.assertFalse(check(fetch=self.read))

    def test_wrong_release(self):
        for change in (dict(prerelease=True), dict(draft=True), dict(published_at=None),
                       dict(tag_name="v162.0.2-rosavio-linux-x64.123"),
                       dict(tag_name="rosavio-beta-win64-20261222040506")):
            with self.subTest(change=change):
                prior = self.release.copy()
                self.release.update(change)
                self.assertFalse(check(fetch=self.read))
                self.release = prior

    def test_incomplete_upload(self):
        for asset in self.release["assets"]:
            asset["state"] = "new"
            self.assertFalse(check(fetch=self.read))
            asset["state"] = "uploaded"

    def test_report_for_different_build_or_failed(self):
        for change in (dict(signatureVerificationDisabled=True), dict(passed=False),
                       dict(after=dict(version=self.version, buildID="20261222040507"))):
            prior = self.report.copy()
            self.report.update(change)
            self.assertFalse(check(fetch=self.read))
            self.report = prior

    def test_inconsistent_feed(self):
        original = self.feed
        for match, replacement in (("542", "124"), ("github.com", "example.org"),
                                   ('appVersion="162.0.2"', 'appVersion="162.0.1"'),
                                   ("sha512", "other"), ("complete", "partial")):
            self.feed = original.replace(match, replacement)
            self.assertFalse(check(fetch=self.read))

    def test_no_evidence_no_build(self):
        def offline(url):
            raise TimeoutError()
        self.assertFalse(admit(fetch=offline))
        self.feed = "broken"
        self.assertFalse(admit(fetch=self.read))

    def test_wait_until_verified(self):
        now = [0]
        self.report["passed"] = False
        def wake(seconds):
            now[0] += seconds
            self.report["passed"] = True
        self.assertTrue(admit(wait_seconds=600, fetch=self.read, clock=lambda: now[0], sleep=wake))
        self.assertEqual(now[0], 300)

    def test_wait_is_bounded(self):
        now = [0]
        self.release["draft"] = True
        self.assertFalse(admit(wait_seconds=310, fetch=self.read, clock=lambda: now[0],
                               sleep=lambda seconds: now.__setitem__(0, now[0] + seconds)))
        self.assertEqual(now[0], 310)


if __name__ == "__main__":
    unittest.main()
