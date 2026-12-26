import sys,unittest
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
import rose26 as r

class Test(unittest.TestCase):
    def setUp(self):
        self.refs={k:v for _,a,b,c,d in r.PAIRS for k,v in [(b,a),(c,d)]}
        self.writes=[]
        self.busy=False
    def api(self,path,method='GET',data=None,missing=False):
        if method=='PATCH':
            self.assertFalse(data['force'])
            self.writes.append(path)
            self.refs[path[len('git/refs/heads/'):]]=data['sha']
        elif path.startswith('compare/'):
            return dict(status='ahead',merge_base_commit=dict(sha=path[8:48]),files=[dict(filename='beta/prepare.py')])
        elif path.startswith('actions/runs?'):
            return dict(total_count=int(self.busy))
        else:
            self.assertTrue(path.startswith('git/ref/heads/'))
            return dict(object=dict(sha=self.refs[path[len('git/ref/heads/'):]]))
    def test_wait(self):
        with patch.object(r,'verify',return_value='waiting'):
            self.assertFalse(r.apply(self))
        self.assertFalse(self.writes)
    def test_failure(self):
        with patch.object(r,'verify',return_value='failed'),self.assertRaises(ValueError):
            r.apply(self)
        self.assertFalse(self.writes)
    def test_busy(self):
        self.busy=True
        with patch.object(r,'verify',return_value='ready'):
            self.assertFalse(r.apply(self))
        self.assertFalse(self.writes)
    def test_stale(self):
        self.refs['beta/windows']='unknown'
        with patch.object(r,'verify',return_value='ready'),self.assertRaises(ValueError):
            r.apply(self)
        self.assertFalse(self.writes)
    def test_once(self):
        with patch.object(r,'verify',return_value='ready'):
            self.assertTrue(r.apply(self))
            self.assertTrue(r.apply(self))
        self.assertEqual(self.writes,['git/refs/heads/beta/linux-x64','git/refs/heads/beta/windows'])
if __name__=='__main__':unittest.main()
