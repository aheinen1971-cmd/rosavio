import base64, unittest,sys,os
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
import beta_watch as w

class TestClock(unittest.TestCase):
    def setUp(self):
        self.sha="a"*40
        self.build="20261222153000"
        self.tag=w.PREFIX+self.build
        self.calls=[]
        self.entries={}
        self.jobs=[]
        self.rel=[dict(name=f"Rosavio Beta 162.0.2 · Windows x64 · {self.build}",tag_name=self.tag,draft=False,prerelease=True)]
        self.target="162.0.3"
        self.drop=False
        self.xml=f'<updates><update appVersion="162.0.2" buildID="{self.build}"><patch URL="https://github.com/{w.REPO}/releases/download/{self.tag}/rosavio-beta-win64.mar"/></update></updates>'
    def api(self,path,method="GET",data=None,missing=False):
        if method!="GET":
            self.calls.append((path,method,data))
            if method=="PUT":
                self.assertNotIn(path,self.entries)
                self.entries[path]=data
            elif self.drop:raise TimeoutError()
            return
        if path.startswith("git/ref"):return {"object":{"sha":self.sha}}
        if path.startswith("contents/versions"):return self.entries.get(path.split("?")[0])
        if path.startswith("contents/rosavio-beta-win64.xml"):return {"content":base64.b64encode(self.xml.encode())}
        raise AssertionError(path)
    def pages(self,path,key=None):
        if path.startswith("actions/"):return self.jobs
        if path.startswith("git/"):return [{"ref":"refs/tags/"+self.tag}]
        if path=="releases":return self.rel
        raise AssertionError(path)
    def check(self):return w.check(self,lambda:self.target,True)[1]
    def test_patch_once(self):
        self.assertEqual(self.check(),"dispatched")
        self.assertEqual(self.check(),"reserved")
        self.assertEqual([x[1] for x in self.calls],["PUT","POST"])
        self.assertEqual(self.calls[-1][2],{"ref":"beta/windows","inputs":{"source":self.sha,"firefox":self.target}})
    def test_major(self):
        self.target="163.0"
        self.assertEqual(self.check(),"dispatched")
    def test_active(self):
        for state in ("queued","pending","waiting","requested","in_progress"):
            self.jobs=[dict(status=state)]
            self.assertEqual(self.check(),"busy")
        self.assertFalse(self.calls)
    def test_old(self):
        for self.target in ("161.0","162.0.2","162.0"):
            self.assertEqual(self.check(),"current")
        self.assertFalse(self.calls)
    def test_invalid(self):
        for self.target in ("163.0b1","163.0esr","nightly","163/1"):
            with self.assertRaises(ValueError):self.check()
        self.assertFalse(self.calls)
    def test_timeout(self):
        self.drop=True
        with self.assertRaises(TimeoutError):self.check()
        self.assertEqual(self.check(),"reserved")
        self.assertEqual(len(self.calls),2)
    def test_no_write_on_change(self):
        self.assertEqual(w.check(self,iter(["163.0","163.0.1"]).__next__,True)[1],"changed")
        self.assertFalse(self.calls)
    def test_corrupt(self):
        self.xml=self.xml.replace("github.com","example.org")
        with self.assertRaises(ValueError):self.check()
        self.assertFalse(self.calls)
    def test_partial(self):
        self.rel=[]
        with self.assertRaises(ValueError):self.check()
        self.assertFalse(self.calls)
    def test_api_error(self):
        with patch.object(self,"pages",side_effect=TimeoutError()):
            with self.assertRaises(TimeoutError):self.check()
        self.assertFalse(self.calls)
    def test_preview(self):
        self.assertEqual(w.check(self,lambda:"163.0")[1],"ready")
        self.assertFalse(self.calls)
