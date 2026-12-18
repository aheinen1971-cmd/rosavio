import pathlib,sys,unittest
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/'scripts'))
import deb_status as d
from unittest.mock import patch

class DebStatus(unittest.TestCase):
    def setUp(self):
        self.build='20261217214259'
        self.linux=dict(version='162.0.1',buildID=self.build,published_at='2026-12-17')
        self.asset=dict(browser_download_url=d.ROOT+'/releases/download/rosavio-deb-apt/rosavio_162.0.1-'+self.build+'_amd64.deb',state='uploaded',download_count=0)
    def test_signed_current(self):
        p=d.progress('162.0.1',self.build,self.linux,'162.0.1',None,{})
        self.assertEqual((p['state'],p['progress']['percent'],p['progress']['steps']),('green',100,['success']*4))
    def test_wait_not_published(self):
        for linux,state in [(self.linux,'yellow'),(None,'gray')]:
            p=d.progress('162.0.1',self.build,linux,'162.0.2',None,{})
            self.assertEqual(p['state'],state)
            self.assertNotEqual(p['progress']['percent'],100)
    def test_phases(self):
        for i in range(5):
            steps=[dict(name=n,status='completed' if j<i else 'in_progress' if j==i else 'pending',conclusion='success' if j<i else None) for j,n in enumerate(d.PHASES)]
            run=dict(id=42,status='completed' if i==4 else 'in_progress',conclusion='success' if i==4 else None)
            p=d.progress('162.0','20261215123456',self.linux,'162.0.1',run,dict(steps=steps))
            self.assertEqual(p['progress']['percent'],min(i,3)*25)
            self.assertEqual(bool(p.get('liveActive')),i<4)
    def test_failed(self):
        run=dict(id=42,status='completed',conclusion='failure')
        p=d.progress('162.0.1','20261215123456',self.linux,'162.0.1',run,{})
        self.assertEqual(p['state'],'red')
        self.assertEqual(p['available']['build'],'20261215123456')
    def test_zero_and_totals(self):
        def other(b):return dict(self.asset,browser_download_url=self.asset['browser_download_url'].replace(self.build,b),download_count=9)
        assets=[self.asset,other('20261215123456'),other('20261219123456'),dict(browser_download_url='Packages.gz',download_count=99)]
        self.assertEqual(d.counts(assets,self.build),dict(current=0,total=9))
        with self.assertRaises(ValueError):d.counts([dict(self.asset,download_count=None)],self.build)
    def test_skip_not_confused_with_progress(self):
        with patch.object(d,'verified_link',return_value=self.asset['browser_download_url']):
            def api(path):
                if 'releases/tags' in path:return {'assets':[self.asset]}
                if 'workflows' in path:return {'workflow_runs':[dict(created_at='2026-12-18',conclusion='success',id=43)]}
                return {'jobs':[dict(name='publish',steps=[dict(name=d.PHASES[1],conclusion='skipped')])]}
            r=d.collect(api,None,dict(self.linux,buildID='20261218123456'),'162.0.1')
            self.assertEqual(r['progress']['percent'],0)
            self.assertNotIn('liveActive',r)
