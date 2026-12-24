import base64, unittest, sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
import beta_linux_handoff as h

class Handoff(unittest.TestCase):
    def setUp(self):
        self.refs={h.REF:h.LINUX,"prepared/beta-studio-linux24":h.NEXT}
        self.calls=[]
        self.issue=""
        self.idle_count=0

    def api(self,path,method="GET",data=None,missing=False):
        if method!="GET":
            self.calls.append((path,method))
            if path=="git/refs":
                self.assertEqual(data,{"ref":"refs/heads/"+h.MARK+"-reserved","sha":h.NEXT})
                self.refs[h.MARK+"-reserved"]=h.NEXT
            elif method=="PATCH":
                self.assertEqual(data,{"sha":h.NEXT,"force":False})
                self.refs[h.REF]=h.NEXT
            else:
                self.assertEqual(data,{"ref":h.REF,"inputs":{"source":h.NEXT}})
            if self.issue=="timeout"+str(len(self.calls)):raise TimeoutError()
            return
        if path.startswith("git/ref/heads/"):
            sha=self.refs.get(path[14:])
            return {"object":{"sha":sha}} if sha else None
        for num,sha,br,feed,platform,pkg in h.PREREQS:
            stem="rosavio-beta-"+platform
            tag=stem+"-20261223000000"
            if path=="actions/runs/"+str(num):
                return dict(head_repository=dict(full_name=h.REPO),head_sha=sha,head_branch=br,run_attempt=1,
                            status="queued" if self.issue==br else "completed",
                            conclusion="failure" if self.issue=="failure" else "success")
            if path=="contents/"+stem+".xml?ref="+feed:
                xml=f'<updates><update appVersion="{h.VERSION}" buildID="20261223000000"><patch URL="https://github.com/{h.REPO}/releases/download/{tag}/{stem}.mar"/></update></updates>'
                return dict(content=base64.b64encode(xml.encode()))
            if path=="releases/tags/"+tag:
                names=[pkg,stem+".xml",stem+".mar","SHA256SUMS.txt","upstream.json","checks.json"]
                return dict(tag_name=tag,target_commitish=sha,draft=self.issue=="draft",prerelease=True,published_at=True,
                            assets=[dict(name=n,state="uploaded",size=1) for n in names if self.issue!="missing"])
        self.fail(path)

    def pages(self,path,key=None):
        for num,sha,*rest in h.PREREQS:
            if path=="actions/runs/"+str(num)+"/jobs":
                return [dict(head_sha=sha,conclusion="success")]*(2 if self.issue=="jobs" else 3)
        if path.startswith("actions/workflows/"):
            self.idle_count+=1
            return [dict(id=51632589217,head_sha=h.LINUX,run_attempt=1,conclusion="failure" if self.issue=="unexpected_failure" else "success",status="waiting" if self.issue=="race"+str(self.idle_count) else "completed")]
        if path=="releases" and self.issue=="released":return [dict(target_commitish=h.NEXT)]
        if path.startswith("actions/artifacts") and self.issue=="artifact":return [1]
        if path.startswith("actions/runs?") and self.issue=="duplicate":return [1]
        return []

    def check(self):return h.handoff(self,lambda:h.VERSION,True)

    def test_consolidated_linux_already_started(self):
        self.refs[h.PREP]=h.LINUX
        self.assertEqual(self.check(),"consumed")
        self.assertFalse(self.calls)

    def test_once(self):
        self.assertEqual(h.handoff(self,lambda:h.VERSION),"ready")
        self.assertFalse(self.calls)
        self.assertEqual(self.check(),"dispatched")
        self.assertEqual(self.check(),"reserved")
        self.assertEqual(self.calls,[("git/refs","POST"),("git/refs/heads/"+h.REF,"PATCH"),("actions/workflows/"+h.FILE+"/dispatches","POST")])

    def test_timeout_each_write(self):
        for i in (1,2,3):
            self.setUp()
            self.issue="timeout"+str(i)
            with self.assertRaises(TimeoutError):self.check()
            self.assertEqual(self.check(),"reserved")
            self.assertEqual(len(self.calls),i)

    def test_fail_closed(self):
        for case in ("unexpected_failure","draft","missing","jobs","beta/windows","beta/linux-x64","failure","race1","race2","duplicate","released"):
            self.setUp()
            self.issue=case
            if case in ("draft","missing","jobs"):
                with self.assertRaises(ValueError):self.check()
            else:self.assertNotEqual(self.check(),"dispatched")
            self.assertFalse(self.calls)

    def test_after_reservation(self):
        for i in (3,4):
            self.setUp()
            self.issue="race"+str(i)
            with self.assertRaises(ValueError):self.check()
            self.assertEqual(self.check(),"reserved")
            self.assertEqual(len(self.calls),i-2)

    def test_moved_or_consumed(self):
        for ref in (h.REF,"prepared/beta-studio-linux24",h.MARK+"-started","rosavio-beta-watch-state"):
            self.setUp()
            self.refs[ref]="other"
            self.assertNotEqual(self.check(),"dispatched")
            self.assertFalse(self.calls)
        self.setUp()
        self.assertEqual(h.handoff(self,lambda:"163.0",True),"blocked")
        self.assertFalse(self.calls)
