import sys,unittest
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
import beta_amo_carry as a

class Carry(unittest.TestCase):
    def setUp(self):
        self.branches=[s[2] for s in a.PREREQS]
        self.refs=dict(zip(self.branches,a.BASE))
        self.refs.update(zip(a.PREP,a.FIX))
        self.refs[a.MARK+"-started"]=a.NEXT
        self.calls=[]
        self.status="completed"
        self.reads=0
        self.race=False
    def api(self,path,method="GET",data=None,missing=False):
        if method=="GET":
            sha=self.refs.get(path.removeprefix("git/ref/heads/"))
            return {"object":{"sha":sha}} if sha else None
        self.assertEqual(method,"PATCH")
        branch=path.removeprefix("git/refs/heads/")
        self.assertEqual(data,{"sha":a.FIX[self.branches.index(branch)],"force":False})
        self.calls.append(branch)
        self.refs[branch]=data["sha"]
    def pages(self,path,key):
        self.reads+=1
        i=int("linux" in path)
        return [dict(id=(123,51383073223)[i],head_sha=a.BASE[i],status="completed",conclusion="success",
                     path=".github/workflows/rosavio-"+("windows","linux")[i]+"-beta.yml"),
                dict(status="queued" if self.race and self.reads>2 else self.status,head_sha="old")]
    @patch.object(a,"verify",return_value="ready")
    def test_once_and_preview(self,verify):
        self.assertEqual(a.carry(self),"ready")
        self.assertFalse(self.calls)
        for _ in range(2):self.assertEqual(a.carry(self,True),"included")
        self.assertEqual(self.calls,self.branches)
    @patch.object(a,"verify",return_value="ready")
    def test_active(self,verify):
        for self.status in ("in_progress","waiting","queued","pending"):
            a.carry(self,True)
        self.assertFalse(self.calls)
    @patch.object(a,"verify",return_value="ready")
    def test_changed_during_check(self,verify):
        self.race=True
        self.assertEqual(a.carry(self,True),"changed")
        self.assertFalse(self.calls)
    @patch.object(a,"verify",return_value="failed")
    def test_failed(self,verify):
        a.carry(self,True)
        self.assertFalse(self.calls)
    @patch.object(a,"verify",return_value="ready")
    def test_moved(self,verify):
        for ref in list(self.refs)+["rosavio-beta-watch-state"]:
            with patch.dict(self.refs,{ref:"other"}):a.carry(self,True)
        self.assertFalse(self.calls)
    @patch.object(a,"verify",return_value="ready")
    def test_partial(self,verify):
        self.refs[self.branches[0]]=a.FIX[0]
        self.assertEqual(a.carry(self,True),"included")
        self.assertEqual(self.calls,self.branches[1:])

    @patch.object(a,"verify")
    def test_corrected_windows_must_publish_first(self,verify):
        self.refs[self.branches[0]]=a.RETRY
        for state in ("waiting","failed"):
            verify.return_value=state
            a.carry(self,True)
            self.assertFalse(self.calls)
        verify.return_value="ready"
        self.assertEqual(a.carry(self,True),"included")
        self.assertEqual(self.calls,self.branches[1:])
        self.assertEqual(self.refs[self.branches[0]],a.RETRY)
        self.assertEqual(a.carry(self,True),"included")
        self.assertEqual(len(self.calls),1)
