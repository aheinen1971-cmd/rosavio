import unittest
from unittest.mock import patch
import admit as a

class Handoff(unittest.TestCase):
    def setUp(self):
        self.refs = {}
        self.source = "f"*40
        self.bad = ""
    def api(self,path,data=None,method=None):
        if path.startswith("git/ref/"):
            return {"object":{"sha":"x" if self.bad=="revision" else self.source}}
        if path.startswith("releases/"):
            return {"target_commitish":a.PRIOR,"draft":self.bad=="draft","prerelease":True}
        if path=="actions/runs/51952555306":
            return dict(head_repository=dict(full_name="aheinen1971-cmd/rosavio"),head_branch="prepared/recover-linux26",head_sha="b026bf9b1f2f58309bf9612da5f2964a240bed13",path=".github/workflows/recover-linux26.yml",run_attempt=1,status="completed",conclusion="failure" if self.bad=="recovery" else "success")
        if path=="actions/runs/51938750448/jobs":
            return dict(jobs=[dict(id=i,name=n,conclusion=c) for i,n,c in [(160584219953,"admission","success"),(160584300938,"linux","success"),(160620516019,"prerelease","failure")]])
        if path.startswith("actions/"):
            win="branch=beta%2Fwindows" in path
            platform="windows" if win else "linux"
            return {"workflow_runs":[dict(id=51938733291 if win else 51938750448,head_sha=a.PRIOR if win else "27da71a7e5acfc4e2ae5da891daa495f4c6d0fb0",
                        head_branch="beta/windows" if win else "beta/linux-x64",
                        path=".github/workflows/rosavio-"+platform+"-beta.yml",
                        status="completed",conclusion="failure" if not win or self.bad=="job" else "success",run_attempt=1),dict(id=51938727950,conclusion="skipped",head_branch="beta/linux-x64")]}
        self.assertEqual((path,method),("git/refs","POST"))
        if data["ref"] in self.refs: raise ValueError("duplicate")
        self.refs[data["ref"]]=data["sha"]
    def invoke(self):
        old=dict(version="163.0" if self.bad=="version" else "162.0.2",id="20261223170000")
        with patch.object(a,"api",self.api),patch.object(a,"previous",return_value=old):
            a.consume_video_finder(self.source)
    def test_once(self):
        self.invoke()
        with self.assertRaises(ValueError): self.invoke()
        self.assertEqual(self.refs,{"refs/heads/"+a.HANDOFF+"-started":self.source})
    def test_block(self):
        for self.bad in ("draft","revision","version","job","recovery"):
            with self.assertRaises(ValueError): self.invoke()
        self.assertFalse(self.refs)
