import base64,datetime as dt,sys,unittest
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
import beta_retention as b
from beta_watch import inventory

class Retain(unittest.TestCase):
    def setUp(self):
        self.now=dt.datetime(2027,4,1,tzinfo=dt.timezone.utc)
        self.runs=[];self.rels=[];self.deleted=[]
        self.artifacts=0;self.bad=False
        for n in range(1,4):
            stamp=f"2027-01-0{n}T12:00:00Z"
            build=f"2027010{n}120000"
            tag=b.PREFIX+build
            self.runs.append(dict(id=n,path=b.PATH,status="completed",head_branch=b.BRANCH,head_sha=str(n)*40,
                run_attempt=1,conclusion="success",event="push",head_repository=dict(full_name=b.REPO),
                run_started_at=stamp,updated_at=stamp))
            self.rels.append(dict(id=n,tag_name=tag,name=f"Rosavio Beta 163.0 · Windows x64 · {build}",target_commitish=str(n)*40,
                 draft=False,prerelease=True,published_at=stamp,updated_at=stamp,body="",assets=[
                 dict(name=f,size=10,digest="sha256:"+"a"*64,state="uploaded",browser_download_url=b.BASE+tag+"/"+f) for f in b.NAMES]))
        self.runs.append(dict(self.runs[0],id=4,head_sha="b"*40,conclusion="failure"))
    def pages(self,path,key=None):
        if path=="releases":return self.rels
        if path.startswith("git/matching"):return [{"ref":"refs/tags/"+b.PREFIX+f"2027010{n}120000"} for n in range(1,4)]
        if path.endswith("/jobs"):
            sha=self.runs[int(path.split("/")[2])-1]["head_sha"]
            return [dict(name=n,head_sha=sha,run_attempt=1,conclusion="success",steps=[
                dict(name=s,conclusion="failure" if self.bad else "success") for s in checks])
                for n,checks in [("windows",b.CHECKS),("prerelease",[b.PUBLISH])]]
        return self.runs
    def api(self,path,method="GET",missing=False):
        if method=="DELETE":
            self.deleted.append(path)
            if path.startswith("actions"):self.runs.pop()
            else:self.rels.pop(0)
            return
        if path.startswith("git/ref"):return {"object":{"sha":"a"*40}}
        if path.startswith("git/commits"):return {"parents":[{"sha":"b"*40}]}
        if path.startswith("contents/versions"):return None
        if path.startswith("contents/"):
            tag=self.rels[-2 if path.endswith("b"*40) else -1]["tag_name"]
            xml=f'<updates><update appVersion="163.0" buildID="{tag[-14:]}"><patch type="complete" hashFunction="sha512" hashValue="{"a"*128}" size="10" URL="{b.BASE}{tag}/{b.MAR}"/></update></updates>'
            return dict(content=base64.b64encode(xml.encode()).decode())
        if "artifacts" in path:return {"total_count":self.artifacts}
        return self.runs[-1] if path.startswith("actions") else self.rels[0]
    def plan(self):return b.plan(self,self.now)
    def test_preview(self):
        self.assertEqual(b.execute(self,self.now,False,lambda r:None)["plan"]["releases"],[1])
        self.assertFalse(self.deleted)
    def test_cleanup(self):
        b.execute(self,self.now,True,lambda r:None)
        self.assertEqual(self.deleted,["actions/runs/4","releases/1"])
        self.assertEqual([r["id"] for r in self.rels],[2,3])
        self.assertEqual(inventory(self,"164.0")[0],"ready")
    def test_no_fallback(self):
        self.rels=self.rels[-1:]
        self.assertIn("skip",self.plan())
    def test_active(self):
        self.runs[-1]["status"]="queued"
        self.assertIn("skip",self.plan())
    def test_artifacts(self):
        self.artifacts=1
        self.assertFalse(self.plan()["runs"])
    def test_regular(self):
        self.rels[0]["prerelease"]=False
        with self.assertRaises(ValueError):self.plan()
    def test_missing_mar(self):
        self.rels[1]["assets"].pop()
        with self.assertRaises(ValueError):self.plan()
    def test_failed_checks(self):
        self.bad=True
        with self.assertRaises(ValueError):self.plan()
    def test_refs(self):
        self.rels[2]["body"]=self.rels[0]["tag_name"]
        self.assertFalse(self.plan()["releases"])
    def test_race(self):
        def changed(_):self.runs[-1]["status"]="in_progress"
        with self.assertRaises(ValueError):b.execute(self,self.now,True,changed)
        self.assertFalse(self.deleted)
    def test_api_error(self):
        with patch.object(self,"api",side_effect=TimeoutError()):
            with self.assertRaises(TimeoutError):b.execute(self,self.now,True,lambda r:None)
        self.assertFalse(self.deleted)
    def test_grace(self):
        self.now=dt.datetime(2027,1,5,tzinfo=dt.timezone.utc)
        self.assertFalse(self.plan()["releases"])
        self.assertFalse(self.plan()["runs"])
