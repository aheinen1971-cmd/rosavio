import sys
import importlib.util,pathlib,unittest,json,subprocess
from unittest.mock import patch
sys.path.insert(0,str(pathlib.Path(__file__).parents[1]/"scripts"))
spec=importlib.util.spec_from_file_location('dashboard',pathlib.Path(__file__).parents[1]/'scripts/build-status-dashboard.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class StatusTests(unittest.TestCase):
 def test_history(self):
  prior={'checkedAt':'2026-06-30T22:15:00Z','downloadHistory':[{'date':'2026-06-01','deb':2}],
         'rows':[{'label':'Paketdownloads','version':'8'},{'label':'DEB','downloads':{'total':2}}]}
  now={'checkedAt':'2026-07-01T10:00:00Z','rows':[{'label':'Paketdownloads','version':'6'},
       {'label':'PDF Digital · Downloads','version':'0'},{'label':'DEB','version':'—'}]}
  self.assertEqual(m.download_history(now,prior),[dict(date='2026-07-01',rosavio=6,deb=2,pdf=0)])
  now['checkedAt']='2026-07-01T22:01:00Z'
  self.assertNotIn('deb',m.download_history(now,prior)[-1])

 def test_target_tags_bind_exact_version_and_platform(self):
  refs=[{'ref':r} for r in ['refs/tags/v160.0.1-rosavio.10','refs/tags/v161.0-rosavio.11','refs/tags/v161.0-rosavio-linux-x64.12','refs/tags/v161.0.1-rosavio.13','refs/tags/v161.0-rosavio.14-extra']]
  self.assertEqual(m.target_run_ids(refs,'161.0','windows'),{11})
  self.assertEqual(m.target_run_ids(refs,'161.0','linux-x64'),{12})
  self.assertEqual(m.target_run_ids([], '161.0','windows'),set())
 def test_windows_successful_skip_does_not_count_as_half_a_build(self):
  job={'status':'completed','conclusion':'success','steps':[{'name':n,'conclusion':'success' if i<2 else 'skipped'} for i,n in enumerate(m.PHASES['Windows'])]}
  self.assertTrue(m.check_only_job(job,'Windows'))
  job['status']='in_progress';job['conclusion']=None
  self.assertFalse(m.check_only_job(job,'Windows'))
  job.update(status='completed',conclusion='failure')
  self.assertFalse(m.check_only_job(job,'Windows'))
 def test_old_windows_run_cannot_supply_new_version_progress(self):
  with patch.object(m,'api') as api:
   selected,run=m.platform_attempt([{'id':45337099596}],44126127051,'Windows','release',set())
   api.assert_not_called()
  self.assertIsNone(selected);self.assertIsNone(run)
  state,detail=m.run_state(selected,'160.0.1','161.0')
  item=m.with_progress(m.row('Windows',state,'160.0.1 → 161.0',detail),selected)
  self.assertEqual(item['progress']['percent'],0)
  self.assertNotIn('steps',item['progress'])
  self.assertNotIn('startedAt',item['progress'])
 def test_active_matching_linux_build_keeps_real_progress(self):
  job={'name':'release','status':'in_progress','steps':[{'name':n,'status':'completed' if i<2 else 'in_progress' if i==2 else 'pending','conclusion':'success' if i<2 else None} for i,n in enumerate(m.PHASES['Linux'])]}
  with patch.object(m,'api',return_value={'jobs':[job]}):
   selected,run=m.platform_attempt([{'id':20}],10,'Linux','release',{20})
  self.assertEqual(run['id'],20)
  self.assertEqual(m.with_progress(m.row('Linux','yellow','161.0',''),selected)['progress']['percent'],33)
 def test_skip_does_not_hide_previous_real_attempt(self):
  skipped={'name':'release','status':'completed','conclusion':'success','steps':[{'name':n,'conclusion':'success' if i<2 else 'skipped'} for i,n in enumerate(m.PHASES['Windows'])]}
  failed={'name':'release','status':'completed','conclusion':'failure','steps':[]}
  with patch.object(m,'api',side_effect=[{'jobs':[skipped]},{'jobs':[failed]}]):
   selected,run=m.platform_attempt([{'id':22},{'id':21}],10,'Windows','release',{21,22})
  self.assertEqual(run['id'],21)
  self.assertEqual(m.run_state(selected,'160.0.1','161.0')[0],'red')
 def test_pdf_metadata_requires_windows_package_and_signature(self):
  release={'draft':False,'prerelease':False,'tag_name':'v1.54.0','published_at':'2026-11-08T13:33:31Z','html_url':'https://github.com/aheinen1971-cmd/pdf-digital/releases/tag/v1.54.0','assets':[{'name':'PDF-Werkbank-1.54.0-Windows.zip','download_count':2},{'name':'PDF-Werkbank-1.54.0-Signatur.json','download_count':8}]}
  with patch.object(m,'api',return_value=[release]) as api:
   rows=m.pdf_rows()
   self.assertEqual(rows[0]['version'],'1.54.0')
   self.assertEqual(rows[1]['version'],'2')
   self.assertEqual(api.call_args.args[1],'aheinen1971-cmd/pdf-digital')
  release['assets'].pop()
  with patch.object(m,'api',return_value=[release]):
   with self.assertRaises(ValueError):m.pdf_rows()
 def test_pdf_paginates_and_excludes_drafts(self):
  draft={'draft':True,'prerelease':False}
  release={'draft':False,'prerelease':False,'tag_name':'v1.0','published_at':'2026-11-08T00:00:00Z','html_url':'https://github.com/aheinen1971-cmd/pdf-digital/releases/tag/v1.0','assets':[{'name':'PDF-Werkbank-1.0-Windows.zip','download_count':3},{'name':'PDF-Werkbank-1.0-Signatur.json','download_count':9}]}
  with patch.object(m,'api',side_effect=[[draft]*100,[release]]) as api:
   self.assertEqual(m.pdf_rows()[1]['version'],'3')
   self.assertEqual(api.call_count,2)
 def test_phase_progress_not_time_estimate(self):
  for label in m.PHASES:
   steps=[{'name':name,'conclusion':'success' if i==0 else None} for i,name in enumerate(m.PHASES[label])]
   result=m.with_progress(m.row(label,'yellow','old','running'),{'steps':steps})
   self.assertEqual(result['progress']['percent'],int(100/len(steps)))
 def test_only_verified_publication_can_reach_100(self):
  job={'steps':[{'name':name,'conclusion':'success'} for name in m.PHASES['Windows']]}
  for state in ['yellow','red']:
   self.assertEqual(m.with_progress(m.row('Windows',state,'old',''),job)['progress']['percent'],99)
  self.assertEqual(m.with_progress(m.row('Windows','green','new',''))['progress']['percent'],100)
 def test_missing_and_failed_steps_are_not_success(self):
  self.assertIsNone(m.with_progress(m.row('Linux','gray','?',''))['progress']['percent'])
  self.assertIsNone(m.with_progress(m.row('Linux','yellow','?',''),{'steps':[{'name':'unexpected','conclusion':'success'}]})['progress']['percent'])
  steps=[{'name':name,'conclusion':'skipped' if i else 'failure'} for i,name in enumerate(m.PHASES['Windows'])]
  self.assertEqual(m.with_progress(m.row('Windows','red','old',''),{'steps':steps})['progress']['percent'],0)
 def test_flatpak_wait_uses_release_identity_even_for_same_firefox_version(self):
  linux={'state':'yellow'}
  self.assertEqual(m.flatpak_wait(linux,'v159.0.1.2','v159.0.1.2','green'),'linux')
  self.assertEqual(m.flatpak_wait(linux,'v159.0.1.3','v159.0.1.2','green'),'flatpak')
  self.assertIsNone(m.flatpak_wait({'state':'green'},'same','same','green'))
  self.assertIsNone(m.flatpak_wait(linux,None,'old','green'))
  self.assertIsNone(m.flatpak_wait(linux,'new','old','red'))
 def test_duration_uses_only_active_phase_start(self):
  steps=[{'name':n,'status':'in_progress' if i==1 else 'completed','started_at':str(i)} for i,n in enumerate(m.PHASES['Windows'])]
  result=m.with_progress(m.row('Windows','yellow','159.0.1',''),{'steps':steps})
  self.assertEqual(result['progress']['startedAt'],'1')
 def test_feature_evidence_requires_post_update_test_and_matching_report(self):
  proof={'passed':True,'workspaceAfterUpdatePassed':True,'workspaceAfter':{'passed':True,'readingPlaceExistedBeforeUpdate':False}}
  old=m.feature_evidence(proof,'v1.2','Windows')
  self.assertEqual(old,{'reading':True,'rose':False})
  proof['workspaceAfter']['rosePathExistedBeforeUpdate']=False
  self.assertTrue(m.feature_evidence(proof,'v1.3','Linux')['download'].endswith('v1.3/Rosavio-Linux-x64.tar.xz'))
  proof['workspaceAfterUpdatePassed']=False
  self.assertFalse(m.feature_evidence(proof,'v1.3','Linux'))
 def test_change_time_persists_across_checks(self):
  import copy
  current={'checkedAt':'2026-11-04T12:00:00Z','rows':[{'label':'Linux','state':'yellow','detail':'running','progress':{'steps':['in_progress'],'startedAt':'2026-11-04T11:00:00Z'}}]}
  m.feature_changes(current,{})
  previous=copy.deepcopy(current)
  current['checkedAt']='2026-11-04T13:00:00Z'
  m.feature_changes(current,previous)
  self.assertEqual(current['rows'][0]['roseChange']['at'],'2026-11-04T11:00:00Z')
  current['rows'][0]['progress']={'steps':['success']}
  m.feature_changes(current,previous)
  self.assertEqual(current['rows'][0]['roseChange']['at'],current['checkedAt'])
 def test_static_publication_only_data_branch(self):
  for head in [None,{'object':{'sha':'old'}}]:
   calls=[]
   def run(args,**kwargs):
    calls.append((args,kwargs))
    if len(calls)==1:
     return subprocess.CompletedProcess(args,0,json.dumps(head),'') if head else subprocess.CompletedProcess(args,1,'','gh: Not Found (HTTP 404)')
    return subprocess.CompletedProcess(args,0,json.dumps({'sha':'new'}),'')
   with patch.object(m.subprocess,'run',side_effect=run):m.publish_static({'schema':1,'rows':[]})
   tree=json.loads(calls[1][1]['input'])['tree']
   self.assertEqual([f['path'] for f in tree],['status.json'])
   self.assertEqual(json.loads(calls[2][1]['input'])['parents'],['old'] if head else [])
   final=json.loads(calls[-1][1]['input'])
   if head:self.assertIs(final['force'],False)
   else:self.assertEqual(final['ref'],'refs/heads/rosavio-status-data')
 def test_rate_limit_never_creates_or_overwrites_branch(self):
  with patch.object(m.subprocess,'run',return_value=subprocess.CompletedProcess([],1,'','gh: API rate limit exceeded (HTTP 403)')) as run:
   with self.assertRaises(RuntimeError):m.publish_static({})
   self.assertEqual(run.call_count,1)
 def test_client_no_longer_uses_github_api(self):
  root=pathlib.Path(__file__).parents[1]/'docs/status'
  js=(root/'status.js').read_text(encoding='utf-8')
  self.assertNotIn('api.github.com',js)
  self.assertIn('rosavio-status-data/status.json',js)
 def test_dashboard_connect_sources(self):
  import re
  docs=pathlib.Path(__file__).parents[1]/'docs'
  common={'https://raw.githubusercontent.com','https://api.github.com',
          'https://rosavio-live.a-heinen1971.workers.dev','wss://rosavio-live.a-heinen1971.workers.dev'}
  for page,extra in [('status',{'https://rosavio-status-clock.a-heinen1971.workers.dev'}),('beta/status',set())]:
   with self.subTest(page=page):
    html=(docs/page/'index.html').read_text(encoding='utf-8')
    policy,=re.findall(r'<meta http-equiv="Content-Security-Policy" content="([^"]+)"',html)
    sources,=[d.split()[1:] for d in policy.split(';') if d.split()[:1]==['connect-src']]
    self.assertCountEqual(sources,common|extra)
 def test_patch_version_beats_run_number(self):
  self.assertGreater(m.release_key({'tag_name':'v159.0.1-rosavio.2'}),m.release_key({'tag_name':'v159.0-rosavio.999999'}))
 def test_successful_skip_not_release(self):
  self.assertEqual(m.run_state({'status':'completed','conclusion':'success'},'159.0','159.0.1')[0],'yellow')
 def test_only_verified_current_is_green(self):
  self.assertEqual(m.run_state(None,'159.0.1','159.0.1')[0],'green')
 def test_active_does_not_mean_complete(self):
  self.assertEqual(m.run_state({'status':'in_progress'},'159.0.1','159.0.1')[0],'yellow')
 def test_failed_and_cancelled_visible(self):
  for conclusion in ['failure','timed_out','cancelled','action_required']:
   self.assertEqual(m.run_state({'status':'completed','conclusion':conclusion},'159.0','159.0.1')[0],'red')
 def test_page_uses_text_not_html(self):
  js=(pathlib.Path(__file__).parents[1]/'docs/status/status.js').read_text(encoding='utf-8')
  self.assertNotIn('innerHTML',js);self.assertIn('textContent',js)
if __name__=='__main__':unittest.main()
