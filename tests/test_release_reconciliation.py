import importlib.util,pathlib,sys,unittest,urllib.error,os
from unittest.mock import patch
sys.path.insert(0,str(pathlib.Path(__file__).parents[1]/'scripts'))
def load(name,file):
 s=importlib.util.spec_from_file_location(name,pathlib.Path(__file__).parents[1]/'scripts'/file);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
w=load('watchdog_exact','build-watchdog.py');d=load('dashboard_exact','build-status-dashboard.py')
TAG='v161.0.1-rosavio.46911527112'
R={'tag_name':TAG,'draft':False,'prerelease':False}
REFS=[{'ref':'refs/tags/'+TAG}]
class Tests(unittest.TestCase):
 def test_recent_flatpak_run_reconciles_stale_filtered_list(self):
  current={'id':20,'path':'.github/workflows/rosavio-flatpak-automatic.yml','head_branch':'main','head_repository':{'full_name':d.REPO}}
  wrong=dict(current,id=21,head_branch='other')
  self.assertEqual(d.reconcile_workflow_runs('rosavio-flatpak-automatic.yml',[{'id':10}],[current,wrong]),[current,{'id':10}])
 def inventory(self,exact):
  c=w.Client();c.pages=lambda route,key=None: REFS if route.startswith('git/') else []
  c.api=lambda route,missing=False:exact
  return c.inventory('161.0.1','Windows')
 def test_stale_collection_exact_publication_prevents_build(self):
  inv=self.inventory(R)
  self.assertEqual(w.decide('161.0.1','Windows',*inv,{'firstSeen':0},10000),'published')
 def test_missing_or_draft_is_not_published(self):
  for exact in [None,dict(R,draft=True),dict(R,prerelease=True)]:
   self.assertFalse(any(not r['draft'] and not r['prerelease'] for r in self.inventory(exact)[2]))
 def test_mismatch_rejected(self):
  with self.assertRaises(ValueError):self.inventory(dict(R,tag_name='wrong'))
 def test_dashboard_stale_draft_replaced(self):
  with patch.dict(os.environ,{},clear=True),patch.object(d,'api',side_effect=[REFS,R]):
   self.assertEqual(d.reconcile_target_releases([dict(R,draft=True)],'161.0.1'),[R])
 def test_dashboard_missing_not_success(self):
  with patch.dict(os.environ,{},clear=True),patch.object(d,'api',side_effect=[REFS,urllib.error.HTTPError('url',404,'missing',{},None)]):
   self.assertEqual(d.reconcile_target_releases([],'161.0.1'),[])
 def test_dashboard_api_error_propagates(self):
  with patch.dict(os.environ,{},clear=True),patch.object(d,'api',side_effect=[REFS,urllib.error.HTTPError('url',403,'forbidden',{},None)]):
   with self.assertRaises(urllib.error.HTTPError):d.reconcile_target_releases([],'161.0.1')
 def test_existing_regular_release_no_extra_lookup(self):
  with patch.object(d,'api',return_value=REFS) as api:
   self.assertEqual(d.reconcile_target_releases([R],'161.0.1'),[R]);self.assertEqual(api.call_count,1)
 def test_other_versions_and_platforms_ignored(self):
  refs=[{'ref':'refs/tags/v161.0.10-rosavio.2'},{'ref':'refs/tags/v161.0.1-rosavio-macos-x64.3'}]
  with patch.object(d,'api',return_value=refs) as api:
   self.assertEqual(d.reconcile_target_releases([],'161.0.1'),[]);self.assertEqual(api.call_count,1)
if __name__=='__main__':unittest.main()
