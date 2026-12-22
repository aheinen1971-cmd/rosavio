import sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
import recover_quick_windows as q

class Decisions(unittest.TestCase):
    def setUp(self):
        self.r=dict(head_sha=q.BASE,id=q.RUN,status="completed",run_attempt=1,head_branch="feature/quick-actions-phase1")
        self.j=dict(self.r,id=q.JOB,name="windows",conclusion="failure",steps=[dict(name="Verify Windows qualification or sign and test a new candidate",conclusion="failure")])
        self.log="Quick actions check timed out: return gBrowser.selectedBrowser.currentURI.spec === 'about:rosavio-notes'; check-quick-actions.cjs:70"
    def decision(self):return q.decide(self.r,self.j,lambda:self.log)
    def test_success_only_reuses(self):
        self.j["conclusion"]=self.j["steps"][0]["conclusion"]="success"
        self.assertEqual(self.decision(),"reuse")
    def test_exact_failure(self):
        self.assertEqual(self.decision(),"corrected")
    def test_other_failure(self):
        self.log="signature failed"
        with self.assertRaises(ValueError):self.decision()
    def test_still_running(self):
        self.r["status"]="in_progress"
        with self.assertRaises(ValueError):self.decision()
    def test_attempt(self):
        self.j["run_attempt"]=2
        with self.assertRaises(ValueError):self.decision()
    def test_other_commit(self):
        self.r["head_sha"]="other"
        with self.assertRaises(ValueError):self.decision()
