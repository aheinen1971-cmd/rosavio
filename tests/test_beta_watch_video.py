import sys,unittest
from unittest.mock import patch
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
import beta_video_handoff as v

class VideoFinder(unittest.TestCase):
    def setUp(self):
        self.refs={v.L[1]:v.LIN_BASE,v.W[1]:v.WIN_BASE,"prepared/vf24-linux":v.LIN,"prepared/vf24-windows":v.WIN}
        self.calls=[]
        self.history={"linux":[self.row(v.LIN_BASE,51655208764)],"windows":[self.row(v.WIN_BASE,11)]}
        self.history["windows"][0].update(status="in_progress",conclusion=None)
        self.job="windows"
        self.check=patch.object(v,"verify",return_value="ready")
        self.verify=self.check.start()
        self.addCleanup(self.check.stop)
    def row(self,sha,num):
        return dict(head_sha=sha,id=num,run_attempt=1,status="completed",conclusion="success")
    def api(self,path,method="GET",data=None,missing=False):
        if method=="GET":
            value=self.refs.get(path.removeprefix("git/ref/heads/"))
            return {"object":{"sha":value}} if value else None
        self.calls.append((path,method,data))
        if path=="git/refs":
            key=data["ref"].removeprefix("refs/heads/")
            self.assertNotIn(key,self.refs)
            self.refs[key]=data["sha"]
        elif method=="PATCH":
            self.assertFalse(data["force"])
            self.refs[path.removeprefix("git/refs/heads/")]=data["sha"]
    def pages(self,path,key=None):
        if path=="releases":return []
        if path.endswith("/jobs"):return [{"name":self.job,"status":"in_progress"}]
        rows=self.history["linux" if "linux-beta" in path else "windows"]
        return [r for r in rows if "head_sha=" not in path or path.endswith(r["head_sha"])]
    def handoff(self,write=True):
        return v.handoff(self,lambda:v.VERSION,write)
    def test_only_once(self):
        self.assertEqual(self.handoff(False),"ready")
        self.assertFalse(self.calls)
        self.assertEqual(self.handoff(),"dispatched")
        self.assertEqual(self.calls[-1][2],{"ref":v.L[1],"inputs":{"source":v.LIN}})
        self.handoff()
        self.assertEqual(len(self.calls),3)
        self.history["linux"].insert(0,self.row(v.LIN,22))
        self.handoff()
        self.assertEqual(len(self.calls),3)
        self.history["windows"][0]=self.row(v.WIN_BASE,11)
        self.assertEqual(self.handoff(),"dispatched")
        self.assertEqual(self.calls[-1][2],{"ref":v.W[1],"inputs":{"source":v.WIN,"firefox":v.VERSION}})
        self.handoff()
        self.assertEqual(len(self.calls),6)
    def test_no_precheck(self):
        self.job="admission"
        self.handoff()
        self.assertFalse(self.calls)
    def test_no_failed(self):
        self.verify.return_value="failed"
        self.handoff()
        self.assertFalse(self.calls)
    def test_active(self):
        self.history["linux"][0]["status"]="in_progress"
        self.handoff()
        self.assertFalse(self.calls)
    def test_reserved(self):
        self.refs["rosavio-vf-linux-51655208764-reserved"]=v.LIN
        self.handoff()
        self.assertFalse(self.calls)
    def test_no_replay(self):
        self.history["linux"].append(self.row(v.LIN,4))
        self.handoff()
        self.assertFalse(self.calls)
