"""Verify the approved Windows artifact without rebuilding Windows."""
import hashlib, json, os, subprocess as sp, sys, tempfile, zipfile
from pathlib import Path
REPO='aheinen1971-cmd/rosavio'
BASE='ef9c55930d99c40822cf09638beca972ff27afd9'
RUN=51937769915
ART=17915716393
DIGEST='9928ae7d8f390b50efe3bcc5112a8d70e54c0074f87c77780690142067a89e41'
ROOT=Path('D:/rv/release')
def check(ok,label):
    if not ok: raise SystemExit('Recovery blocked: '+label)
def api(path):
    return json.loads(sp.check_output(['gh','api',f'repos/{REPO}/{path}']))
def restore():
    check(os.environ['GITHUB_REPOSITORY']==REPO and os.environ['GITHUB_REF']=='refs/heads/feature/stableclick26' and os.environ['GITHUB_RUN_ATTEMPT']=='1','unexpected source')
    diff=api(f"compare/{BASE}...{os.environ['GITHUB_SHA']}")
    allowed={'.github/rosavio-approved.json','.github/workflows/rosavio-feature-tests.yml','scripts/recover-windows-51937769915.py','scripts/check-workspace.cjs','tests/pdf-release-redirect.test.cjs'}
    check(diff['merge_base_commit']['sha']==BASE and {x['filename'] for x in diff['files']}==allowed and all(x['status'] in ('modified','added') for x in diff['files']),'changed product')
    run=api(f'actions/runs/{RUN}')
    check(run['head_sha']==BASE and run['run_attempt']==1 and run['status']=='completed' and run['path']=='.github/workflows/rosavio-feature-tests.yml','source run')
    job,=[j for j in api(f'actions/runs/{RUN}/jobs')['jobs'] if j['name']=='windows']
    check(job['conclusion']=='success' and job['steps'] and all(s['conclusion']=='success' for s in job['steps']),'Windows qualification')
    meta=api(f'actions/artifacts/{ART}')
    check(meta['workflow_run']['id']==RUN and meta['name']==f'rosavio-feature-windows-{RUN}' and not meta['expired'] and meta['digest']=='sha256:'+DIGEST,'artifact identity')
    check(not ROOT.exists() or not any(ROOT.iterdir()),'output not empty')
    with tempfile.TemporaryFile() as f:
        sp.run(['gh','api',f'repos/{REPO}/actions/artifacts/{ART}/zip'],stdout=f,check=True)
        f.seek(0)
        check(hashlib.file_digest(f,'sha256').hexdigest()==DIGEST,'archive SHA256')
        with zipfile.ZipFile(f) as z:
            for n in z.namelist():
                check(not Path(n).is_absolute() and '..' not in Path(n).parts and chr(92) not in n and ':' not in n,'unsafe path')
                z.extract(n,ROOT)
def verify():
    read=lambda name:json.loads((ROOT/name).read_bytes())
    release=read('release.json')
    update=read('local-update-test.json')
    check(release['signatureVerified'] is True and update['passed'] is True and update['after']['buildID']==release['buildID'] and release['appVersion']=='162.0.2','Windows signature/update')
    check(len(read('locale-check/report.json')['languages'])==20,'Windows languages')
    print('Verified prior Windows package',ART,release['buildID'])
if __name__=='__main__':
    if len(sys.argv)==1:restore()
    verify()
