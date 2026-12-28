"""MPL-2.0. Offline admission and publication checks."""
import base64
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
        self.build = "20261229190619"
        self.tag = "v162.0.2-rosavio-linux-x64.123"
        self.mar = f"rosavio-linux-x64-{self.build}.complete.mar"
        self.feed = gate.BASE + gate.FEED + "/" + gate.XML
        self.base = gate.BASE + self.tag + "/"
        self.data = {gate.MOZ: {"LATEST_FIREFOX_VERSION": self.version},
                     gate.API + "actions/runs/123": dict(status="completed", conclusion="success",
                                                        head_repository=dict(full_name=gate.REPO)),
                     gate.API + "git/matching-refs/tags/rosavio-beta-linux-x64-": [
                         {"ref":"refs/tags/rosavio-beta-linux-x64-20261227003652"},{"ref":"refs/tags/rosavio-beta-linux-x64-20261227102804"}, {"ref":"refs/tags/rosavio-beta-linux-x64-20261227130343"},{"ref":"refs/tags/rosavio-beta-linux-x64-20261223105542"},{"ref":"refs/tags/rosavio-beta-linux-x64-20261223163613"},{"ref":"refs/tags/rosavio-beta-linux-x64-20261224022947"},{"ref":"refs/tags/rosavio-beta-linux-x64-20261224105545"},{"ref":"refs/tags/rosavio-beta-linux-x64-20261224194640"},{"ref":"refs/tags/rosavio-beta-linux-x64-20261224224254"},{"ref":"refs/tags/rosavio-beta-linux-x64-20261225041323"},{"ref":"refs/tags/rosavio-beta-linux-x64-20261225121804"},{"ref":"refs/tags/rosavio-beta-linux-x64-20261225174257"},{"ref":"refs/tags/rosavio-beta-linux-x64-20261226110826"},{"ref":"refs/tags/rosavio-beta-linux-x64-20261226183953"},{"ref":"refs/tags/rosavio-beta-linux-x64-20261226213905"},{"ref":gate.OLDER},{"ref":gate.FALLBACK},{"ref":"refs/tags/rosavio-beta-linux-x64-20261229000000"}]}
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

    def prior_data(self):
        for target, branch, feed, sha, run in [
            ("win64","beta/windows","rosavio-beta-feed",gate.WINDOWS,"52183592603"),
            ("linux-x64",gate.BRANCH,gate.BETA_FEED,gate.PREVIOUS,"52183601944")
        ]:
            head = ("b" if target=="linux-x64" else "c")*40
            build = "20261229000000"
            tag = f"rosavio-beta-{target}-{build}"
            base = gate.BASE + tag + "/"
            mar = "rosavio-beta-" + target + ".mar"
            xml = "rosavio-beta-" + target + ".xml"
            data = (f'<updates><update appVersion="162.0.2" buildID="{build}">'
                    f'<patch type="complete" URL="{base+mar}" hashFunction="sha512" '
                    f'hashValue="{"b"*128}" size="3"/></update></updates>').encode()
            self.data[gate.API+"actions/runs/"+run] = dict(head_repository=dict(full_name=gate.REPO),
                head_sha=sha, head_branch=branch, run_attempt=1, status="completed", conclusion="success")
            self.data[gate.API+"git/ref/heads/"+feed] = dict(object=dict(sha=head))
            self.data[f"https://raw.githubusercontent.com/{gate.REPO}/{head}/{xml}"] = data
            assets = []
            proof = dict(run=run, commit=sha, buildID=build, archive=hashlib.sha256(b"tar").hexdigest(),
                mar=hashlib.sha256(b"mar").hexdigest(), signatureVerified=True, tamperRejected=True,
                updateAndRestart=True, profilePreserved=True, quickActions=True)
            files = {mar:b"mar",xml:data}
            if target == "linux-x64":
                files.update({gate.ARCHIVE:b"tar", "checks.json":json.dumps(proof).encode()})
            else:
                files["Rosavio-Beta-Setup.exe"] = b"setup"
            for name, value in files.items():
                self.data[base+name] = value
                assets.append(dict(name=name, state="uploaded", size=len(value), browser_download_url=base+name,
                                   digest="sha256:" + hashlib.sha256(value).hexdigest()))
            self.data[gate.API+"releases/tags/"+tag] = dict(tag_name=tag, target_commitish=sha,
                prerelease=True, draft=False, published_at="2026", assets=assets)

    def prior(self):
        def read(url):
            value = self.data[url]
            return value if isinstance(value, bytes) else json.dumps(value).encode()
        return gate.previous(read)

    def pinned_pair(self, data, published):
        self.prior_data()
        name = "rosavio-beta-win64.xml"
        tag = "rosavio-beta-win64-20261223003654"
        base = gate.BASE + tag + "/"
        rel = self.data[gate.API+"releases/tags/rosavio-beta-win64-20261229000000"]
        self.data[gate.API+"releases/tags/"+tag] = rel
        rel["tag_name"] = tag
        self.data[f"https://raw.githubusercontent.com/{gate.REPO}/{'c'*40}/{name}"] = data
        self.data[base+name] = published
        for item in rel["assets"]:
            item["browser_download_url"] = base + item["name"]
            if item["name"] == name:
                item.update(size=len(published), digest="sha256:" + hashlib.sha256(published).hexdigest())
            elif item["name"].endswith(".mar"):
                item["size"] = 169291036
        return rel

    def test_pinned_windows_final_cr_only(self):
        data = b'<updates><update type="minor" displayVersion="162.0.2" appVersion="162.0.2" platformVersion="162.0.2" buildID="20261223003654"><patch type="complete" URL="https://github.com/aheinen1971-cmd/rosavio/releases/download/rosavio-beta-win64-20261223003654/rosavio-beta-win64.mar" hashFunction="sha512" hashValue="c5a301fc6b2f96e6ee9aee2c81faeee586660f8daf161a4020da7a47c65d7040affe7e609e000329bd104875c8e61787abedb46a3f8517123a7004462de31fee" size="169291036" /></update></updates>\n'
        published = data[:-1] + b"\r\n"
        self.assertEqual(hashlib.sha256(published).hexdigest(),
                         "7174c7784a1c823a4a0a5350f96ddd42ad540d07f98c7fa5f6ec6a91fd561184")
        rel = self.pinned_pair(data, published)
        self.assertEqual(self.prior()["head"], "b"*40)
        next(a for a in rel["assets"] if a["name"].endswith(".xml"))["digest"] = "sha256:" + "0"*64
        with self.assertRaisesRegex(ValueError, "Digest"):
            self.prior()
        for feed, asset in [(data, published+b" "), (data, published+b"\n"),
                            (data, published.replace(b"minor", b"major")),
                            (data.replace(b"minor", b"major"), published.replace(b"minor", b"major")),
                            (published, data), (data[:-1], published)]:
            self.pinned_pair(feed, asset)
            with self.assertRaisesRegex(ValueError, "Beta XML mismatch"):
                self.prior()

    def test_no_general_newline_exception(self):
        for target, letter in (("linux-x64", "b"), ("win64", "c")):
            self.prior_data()
            name = "rosavio-beta-" + target + ".xml"
            tag = "rosavio-beta-" + target + "-20261229000000"
            key = f"https://raw.githubusercontent.com/{gate.REPO}/{letter*40}/{name}"
            self.data[key] += b"\n"
            published = self.data[key][:-1] + b"\r\n"
            self.data[gate.BASE + tag + "/" + name] = published
            rel = self.data[gate.API+"releases/tags/"+tag]
            item = next(a for a in rel["assets"] if a["name"] == name)
            item.update(size=len(published), digest="sha256:" + hashlib.sha256(published).hexdigest())
            with self.assertRaisesRegex(ValueError, "Beta XML mismatch"):
                self.prior()

    def test_parallel_windows_only_after_success(self):
        self.prior_data()
        key="rosavio-beta-win64-20261229000000"
        rel=self.data[gate.API+"releases/tags/"+key]
        sha="d"*40
        rel["target_commitish"]=sha
        run=dict(self.data[gate.API+"actions/runs/52183592603"],head_sha=sha)
        for name,value in [("upstream.json",b'{"run":"51361747926","version":"163.0b7"}'),
                           ("rosavio-beta-win64.xml",self.data[gate.BASE+key+"/rosavio-beta-win64.xml"].replace(b'appVersion="162.0.2"',b'appVersion="163.0" displayVersion="163.0b7"'))]:
            url=gate.BASE+key+"/"+name
            self.data[url]=value
            rel["assets"]=[a for a in rel["assets"] if a["name"]!=name]
            rel["assets"].append(dict(name=name,state="uploaded",size=len(value),browser_download_url=url,digest="sha256:"+hashlib.sha256(value).hexdigest()))
            if name.endswith(".xml"):self.data[f"https://raw.githubusercontent.com/{gate.REPO}/{'c'*40}/{name}"]=value
        self.data[gate.API+"actions/runs/51361747926"] = run
        self.assertEqual(self.prior()["head"],"b"*40)
        run["status"] = "in_progress"
        with self.assertRaises(ValueError):
            self.prior()

    def test_no_duplicate(self):
        self.prior_data()
        self.assertEqual(self.prior()["head"],"b"*40)
        self.data[gate.API+"git/matching-refs/tags/rosavio-beta-linux-x64-"].append({"ref":"other"})
        with self.assertRaises(ValueError):
            self.prior()

    def test_both_successful_runs_required(self):
        for run in ("52183592603", "52183601944"):
            self.prior_data()
            self.data[gate.API+"actions/runs/"+run]["conclusion"] = "failure"
            with self.assertRaises(ValueError):
                self.prior()

    def test_wrong_predecessor_and_bad_assets(self):
        for key,value in (("target_commitish","a"*40),("prerelease",False)):
            self.prior_data()
            self.data[gate.API+"releases/tags/rosavio-beta-linux-x64-20261229000000"][key] = value
            with self.assertRaises(ValueError):
                self.prior()
        for file in ("checks.json",gate.BETA_XML):
            self.prior_data()
            self.data[gate.BASE+"rosavio-beta-linux-x64-20261229000000/"+file] += b" "
            with self.assertRaises(ValueError):
                self.prior()

    def test_advance_feed_only_from_tested_parent(self):
        self.prior_data()
        old = self.prior()
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, GITHUB_SHA="a"*40, GITHUB_RUN_ID="1"):
            folder = Path(tmp)
            info = dict(buildID=self.build, version=self.version, commit="a"*40, run="1", previous=old)
            (folder/release.DATA).write_text(json.dumps(info))
            (folder/release.ARCHIVE).write_bytes(b"archive")
            (folder/release.MAR).write_bytes(b"test")
            (folder/gate.BETA_XML).write_text(release.xml(folder, info))
            (folder/release.TEST).write_text(json.dumps(release.evidence(folder, info)))
            refs={gate.BRANCH:"a"*40, gate.BETA_FEED:old["head"]}
            name = release.tag(info)
            def api(path, data=None, method=None):
                if path.startswith("git/ref/heads/"):
                    return {"object":{"sha":refs[path.removeprefix("git/ref/heads/")]}}
                if path=="releases/tags/"+name:
                    return dict(prerelease=True,draft=False,published_at="2026",target_commitish="a"*40,
                        html_url="mock", assets=[dict(name=p.name,state="uploaded",
                        digest="sha256:"+release.digest(p), browser_download_url=gate.BASE+name+"/"+p.name)
                        for p in folder.iterdir()])
                if path=="releases/latest":
                    return dict(tag_name="stable")
                if path=="git/trees":
                    return dict(sha="tree",tree=[dict(sha="blob")])
                if path=="git/commits":
                    self.assertEqual(data["parents"],[old["head"]])
                    return dict(sha="d"*40)
                if path=="git/refs/heads/"+gate.BETA_FEED:
                    self.assertEqual((method,data),("PATCH",dict(sha="d"*40,force=False)))
                    refs[gate.BETA_FEED]=data["sha"]
                    return {}
                if path=="git/blobs/blob":
                    return dict(content=base64.b64encode((folder/gate.BETA_XML).read_bytes()))
                self.fail(path)
            with patch.object(release,"check",return_value=self.version), patch.object(release,"api",api), \
                    patch.object(release,"previous",return_value={**old,"head":"f"*40}) as prev, \
                    patch.object(release,"gh") as gh:
                with self.assertRaises(ValueError):
                    release.publish(folder)
                gh.assert_not_called()
                prev.return_value=old
                release.publish(folder)
                self.assertIn("--latest=false",gh.call_args.args)
                self.assertIn("--prerelease",gh.call_args.args)
                self.assertEqual(refs[gate.BETA_FEED],"d"*40)

    def test_publication(self):
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, GITHUB_SHA="a"*40, GITHUB_RUN_ID="1"):
            folder = Path(tmp)
            info = dict(buildID=self.build, version=self.version, commit="a"*40, run="1", previous=dict(buildID="20261229000000"))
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
