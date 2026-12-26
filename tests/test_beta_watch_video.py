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
    def ui_setup(self):
        for item,number in [(v.UI_L,51722366962),(v.UI_W,51722350733)]:
            self.refs[item[1]]=item[2]
            self.refs["prepared/modern25-"+item[0]]=item[3]
            self.history[item[0]]=[self.row(item[2],number)]
    def test_ui_both_once(self):
        self.ui_setup()
        self.assertEqual(v.ui_handoff(self,lambda:v.VERSION),"ready")
        self.assertFalse(self.calls)
        self.assertEqual(v.ui_handoff(self,lambda:v.VERSION,True),"dispatched")
        self.assertEqual(self.calls[2][2]["inputs"],dict(source=v.UI_W[3],firefox=v.VERSION))
        self.assertEqual(self.calls[5][2]["inputs"],dict(source=v.UI_L[3]))
        v.ui_handoff(self,lambda:v.VERSION,True)
        self.assertEqual(len(self.calls),6)
    def test_ui_no_duplicate(self):
        self.ui_setup()
        self.history["windows"][0]["status"]="queued"
        v.ui_handoff(self,lambda:v.VERSION,True)
        self.assertFalse(self.calls)
    def test_ui_failed_proof(self):
        self.ui_setup()
        self.verify.return_value="failed"
        v.ui_handoff(self,lambda:v.VERSION,True)
        self.assertFalse(self.calls)
    def test_ui_partial_transfer(self):
        self.ui_setup()
        self.refs["rosavio-modern-win-51722350733-started"]=self.refs[v.W[1]]=v.UI_W[3]
        self.history["windows"]=[self.row(v.UI_W[3],31)]
        self.assertEqual(v.ui_handoff(self,lambda:v.VERSION,True),"dispatched")
        self.assertEqual(len(self.calls),3)
        self.assertEqual(self.calls[2][2]["inputs"],dict(source=v.UI_L[3]))

    def test_radeon_only_once(self):
        self.refs[v.L[1]]=self.refs["rosavio-radeon-linux-51779361523-started"]=v.RADEON[2]
        self.refs["prepared/radeon25-api-linux"]=v.RADEON[3]
        row=self.row(v.RADEON[2],51782885869)
        self.history["linux"]=[row]
        run=lambda:v.radeon_handoff(self,lambda:v.VERSION,True)
        self.assertEqual(run(),"blocked")
        row.update(conclusion="failure",status="in_progress")
        self.assertEqual(run(),"blocked")
        row.update(status="completed")
        self.assertFalse(self.calls)
        self.assertEqual(run(),"dispatched")
        self.assertEqual(run(),"reserved")
        self.assertEqual(len(self.calls),3)
        self.assertEqual(self.calls[-1][2],dict(ref=v.L[1],inputs=dict(source=v.RADEON[3])))

    def test_blue8_exactly_once(self):
        for item,number in ((v.BLUE_W,51779344427),(v.BLUE_L,51783579175)):
            name,branch,base,sha=item
            self.refs[branch]=base
            self.refs["prepared/blue8-"+name]=sha
            self.history[name]=[self.row(base,number)]
        def run(write=True):
            return v.blue8_handoff(self,lambda:v.VERSION,write)
        self.assertEqual(run(False),"ready")
        self.history["linux"][0]["status"]="queued"
        self.assertEqual(run(),"blocked")
        self.history["linux"][0]["status"]="completed"
        self.assertFalse(self.calls)
        self.assertEqual(run(),"dispatched")
        self.assertEqual(run(),"waiting")
        self.assertEqual(len(self.calls),6)
        self.assertEqual(self.calls[2][2]["inputs"],dict(source=v.BLUE_W[3],firefox=v.VERSION))
        self.assertEqual(self.calls[5][2]["inputs"],dict(source=v.BLUE_L[3]))
        for name,item in (("win",v.BLUE_W),("linux",v.BLUE_L)):
            self.refs["rosavio-blue8-"+name+"-51779344427-started"]=item[3]
        self.assertEqual(run(),"consumed")
        self.assertEqual(len(self.calls),6)


    def test_next26(self):
        import next26
        for item,num in next26.pairs:
            platform,branch,base,candidate=item
            self.refs[branch]=base
            self.refs["prepared/next26-"+platform]=candidate
            self.history[platform]=[self.row(base,num)]
            if platform=="linux": self.history[platform][0]["conclusion"]="failure"
        with patch.object(next26,"verify",return_value="waiting"):
            self.assertFalse(next26.check(self))
        with patch.object(next26,"verify",return_value="ready"),patch.object(next26,"stable",return_value=v.VERSION):
            self.assertTrue(next26.check(self))
            self.assertFalse(self.calls)
            for item,num in next26.pairs:
                self.assertEqual(v.transfer(self,next26.stable,item,num,True),"dispatched")
                self.assertEqual(v.transfer(self,next26.stable,item,num,True),"reserved")
                self.assertEqual(self.calls[-1][2]["inputs"]["source"],item[3])
            self.assertEqual(len(self.calls),6)
