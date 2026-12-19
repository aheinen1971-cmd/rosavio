import importlib.util, unittest, os
from pathlib import Path
from unittest.mock import patch
spec=importlib.util.spec_from_file_location('approval',Path(__file__).resolve().parents[1]/'scripts/approved-promotion.py')
p=importlib.util.module_from_spec(spec)
spec.loader.exec_module(p)
a=dict(run=123,sha='a'*40,publish=True)
r=dict(id=123,head_sha=a['sha'],path='.github/workflows/rosavio-feature-tests.yml',
       head_repository=dict(full_name=p.REPO),event='push',run_attempt=1,status='completed',conclusion='success')

class Approval(unittest.TestCase):
 def test_approval(self):
  self.assertTrue(p.validate(a,r))
  self.assertFalse(p.validate(a,dict(r,status='queued')))
  for x in [False,1,None]:
   with self.assertRaises(SystemExit):p.validate(dict(a,publish=x),r)
 def test_mismatch(self):
  for key,val in dict(id=124,head_sha='b'*40,path='other',event='pull_request',run_attempt=2,head_repository={'full_name':'fork'}).items():
   with self.subTest(key=key),self.assertRaises(SystemExit):p.validate(a,dict(r,**{key:val}))
 def test_not_passed(self):
  for status in ('failure','timed_out','skipped','cancelled',None):
   with self.assertRaises(SystemExit):p.validate(a,dict(r,conclusion=status))
 def test_no_approval(self):
  with patch.object(p.Path,'exists',return_value=False),patch.object(p,'api') as api:
   p.gate()
   api.assert_not_called()
 def test_gate(self):
  jobs=[dict(name=n,conclusion='success',steps=[dict(conclusion='success')]) for n in ('windows','linux-flatpak')]
  arts=[dict(name='rosavio-feature-'+j['name']+'-123',expired=False) for j in jobs]
  with patch.dict(os.environ,GITHUB_EVENT_NAME='push'),patch.object(p.Path,'exists',return_value=True),patch.object(p,'read',return_value=a),patch.object(p,'output') as out,patch.object(p.subprocess,'run'),patch.object(p.subprocess,'check_output',return_value='.github/rosavio-approved.json'),patch.object(p,'consumed',return_value=False) as consumed,patch.object(p,'api') as api:
   def setup():api.side_effect=[r,dict(total_count=2,jobs=jobs),dict(total_count=2,artifacts=arts)]
   setup()
   p.gate()
   out.assert_called_once_with(run=123,sha=a['sha'])
   out.reset_mock()
   arts[0]['expired']=True
   setup()
   with self.assertRaises(SystemExit):p.gate()
   jobs[1]['steps'][0]['conclusion']='skipped'
   setup()
   with self.assertRaises(SystemExit):p.gate()
   consumed.return_value=True
   setup()
   p.gate()
   out.assert_not_called()
 def test_no_duplicate_dispatch(self):
  with patch.dict(os.environ,GITHUB_RUN_ATTEMPT='1'),patch.object(p,'api',return_value=dict(total_count=1)) as api:
   with self.assertRaises(SystemExit):p.derivatives()
   self.assertEqual(api.call_count,1)
 def test_reservation(self):
  from io import BytesIO
  env=dict(GITHUB_RUN_ID='456',GITHUB_RUN_ATTEMPT='1',QUALIFICATION='123',GITHUB_SHA='b'*40,APP_VERSION='162.0.1',WINDOWS_BUILD='20261219021546',LINUX_BUILD='20261219034818')
  def feed(build):
   return BytesIO(f'<updates><update appVersion="162.0.1" buildID="{build}"/></updates>'.encode())
  with patch.dict(os.environ,env),patch.object(p,'read',return_value=a),patch.object(p,'api') as api,patch.object(p,'urlopen') as fetch:
   api.side_effect=[dict(sha=env['GITHUB_SHA']),r,{},{}]
   fetch.side_effect=[feed('20261218213129'),feed('20261218230341')]
   p.reserve()
   self.assertEqual(api.call_args.args[2],'PUT')
   self.assertNotIn('sha',api.call_args.args[1])
   for build in ['20261219021546','20261220000000']:
    api.reset_mock()
    api.side_effect=[dict(sha=env['GITHUB_SHA']),r]
    fetch.side_effect=[feed(build)]
    with self.assertRaises(SystemExit):p.reserve()
    self.assertEqual(api.call_count,2)
   api.reset_mock()
   api.side_effect=[dict(sha='other')]
   with self.assertRaises(SystemExit):p.reserve()
   self.assertEqual(api.call_count,1)
 def test_derived_only(self):
  with patch.dict(os.environ,GITHUB_RUN_ATTEMPT='1'),patch.object(p,'api',return_value=dict(total_count=0)) as api:
   p.derivatives()
   targets=[c.args[0] for c in api.call_args_list if len(c.args)>1]
   self.assertEqual(targets,['actions/workflows/rosavio-flatpak-automatic.yml/dispatches','actions/workflows/rosavio-deb.yml/dispatches'])

if __name__=='__main__':unittest.main()
