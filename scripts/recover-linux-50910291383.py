"""Resume the signed 50910291383 candidates without recompiling either browser."""
import hashlib, json, os, shutil, subprocess as sp, sys, tarfile, tempfile, zipfile
from pathlib import Path
REPO='aheinen1971-cmd/rosavio'
BASE='7f671d3487cc3e6233b6b15fca6ac2b3bad2feeb'
RUN=50910291383
NATIVE=Path('unix-results/linux-x64')
TMP=Path(os.environ['RUNNER_TEMP'])/'rosavio-native'
ASSETS={
 'windows':(17497003671,'1be533137dc5826270e67c4395d0f2dbb8a1ee153b8d5c239fad547d35f555f7'),
 'linux-flatpak':(17494873055,'8c074c84d077f7d390692e122e813c009b132dbd19e306bfb0477bacea91db9d')}
def check(ok,label):
 if not ok: raise SystemExit('Recovery blocked: '+label)
def read(p):return json.loads(Path(p).read_bytes())
def api(path):return json.loads(sp.check_output(['gh','api',f'repos/{REPO}/{path}']))
def restore(platform):
 check(os.environ['GITHUB_REPOSITORY']==REPO and os.environ['GITHUB_REF']=='refs/heads/feature/linux-recovery-50910291383','unexpected source')
 diff=api(f"compare/{BASE}...{os.environ['GITHUB_SHA']}")
 allowed={'.github/rosavio-approved.json','.github/workflows/rosavio-feature-tests.yml','scripts/recover-linux-50910291383.py','scripts/check-workspace.cjs','tests/pdf-release-redirect.test.cjs'}
 check(diff['merge_base_commit']['sha']==BASE and all(x['filename'] in allowed and x['status'] in ('modified','added') for x in diff['files']),'changed product')
 run=api(f'actions/runs/{RUN}')
 check(run['head_sha']==BASE and run['run_attempt']==1 and run['status']=='completed','source run')
 jobs=api(f'actions/runs/{RUN}/jobs')['jobs']
 job,=[j for j in jobs if j['name']==platform]
 if platform=='windows':
  check(job['conclusion']=='success' and all(s['conclusion']=='success' for s in job['steps']),'Windows qualification')
 else:
  check(job['id']==157152955423 and any(s['name'].startswith('Build and test Linux') and s['conclusion']=='success' for s in job['steps']),'Linux build')
 aid,digest=ASSETS[platform]
 meta=api(f'actions/artifacts/{aid}')
 check(meta['workflow_run']['id']==RUN and meta['name']==f'rosavio-feature-{platform}-{RUN}' and not meta['expired'] and meta['digest']=='sha256:'+digest,'artifact identity')
 with tempfile.TemporaryFile() as f:
  sp.run(['gh','api',f'repos/{REPO}/actions/artifacts/{aid}/zip'],stdout=f,check=True)
  f.seek(0)
  check(hashlib.file_digest(f,'sha256').hexdigest()==digest,'archive SHA256')
  with zipfile.ZipFile(f) as z:
   root=Path('D:/rv/release') if platform=='windows' else Path.cwd()
   for n in z.namelist():
    check(not Path(n).is_absolute() and '..' not in Path(n).parts and '\\' not in n and ':' not in n,'unsafe path')
    if platform!='windows':
     check(n.startswith('unix-results/'),'unexpected directory')
     if '/release/' in n and not (n.endswith('/release/release.json') or n.endswith('/release/rosavio-linux-x64-20261222000550.complete.mar')):continue
    z.extract(n,root)
 print('Verified artifact',aid,digest)
def windows():
 root=Path('D:/rv/release')
 check(read(root/'release.json')['signatureVerified'] and read(root/'local-update-test.json')['passed'],'Windows signature/update')
 check(len(read(root/'locale-check/report.json')['languages'])==20,'Windows languages')
def linux():
 release=NATIVE/'release'
 r=read(release/'release.json')
 check(r['signatureVerified'] and r['tamperNegativeTestPassed'] and r['buildID']=='20261222000550' and r['appVersion']=='162.0.2','signed Linux candidate')
 check(read(NATIVE/'updated-locale-check/report.json')['passed'],'Linux locales')
 TMP.mkdir(parents=True,exist_ok=False)
 archive=TMP/'baseline.tar.xz'
 sp.run(['curl','-fsSL','--retry','2','--proto','=https','-o',archive,'https://github.com/'+REPO+'/releases/download/v162.0.2-rosavio-linux-x64.50820144136/Rosavio-Linux-x64.tar.xz'],check=True)
 with archive.open('rb') as f:check(hashlib.file_digest(f,'sha256').hexdigest()=='c129f1ad4581cebc40236807a74b775c20469a0465a7a2c929873c065f8a560b','published baseline')
 with tarfile.open(archive) as tf:tf.extractall(TMP/'baseline',filter='data')
 old=TMP/'baseline/rosavio'
 sp.run(['node','scripts/test-unix-update.cjs',old,release,'linux-x64'],env={**os.environ,'ROSAVIO_CHECK_WORKSPACE':'1','ROSAVIO_CHECK_BROWSER_PAGES':'1'},check=True)
 proof=read(release/'local-update-test.json')
 check(proof['passed'] and proof['after']['buildID']==r['buildID'] and proof['before']['buildID']=='20261221155647','update evidence')
 candidate=TMP/'candidate/rosavio'
 shutil.copytree(release/'local-update/rosavio',candidate,symlinks=True)
 (NATIVE/'paths.json').write_text(json.dumps(dict(package=str(candidate),baseline=str(old),platform='linux-x64')))
 report=read(NATIVE/'build.json')
 report.update(signedLocalUpdateTestPassed=True,nativeAutoupdateTestPassed=False,published=False,state='signed local update passed; public native update test and release still required')
 (NATIVE/'build.json').write_text(json.dumps(report,indent=2))
if __name__=='__main__':
 if sys.argv[1]=='restore':restore(sys.argv[2])
 elif sys.argv[1]=='windows':windows()
 elif sys.argv[1]=='linux':linux()
 else:raise SystemExit('Unknown operation')
