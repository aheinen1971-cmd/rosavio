"""Promote only an explicitly approved, successful, first-attempt Rosavio qualification."""
import base64, json, os, re, subprocess, sys
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError

REPO = 'aheinen1971-cmd/rosavio'
APPROVAL = '.github/rosavio-approved.json'
STATE = 'rosavio-promotion-state'

def require(ok, label):
    if not ok:
        raise SystemExit(label)

def api(path, body=None, method=None):
    req = Request('https://api.github.com/repos/'+REPO+'/'+path,
                  headers={'Authorization':'Bearer '+os.environ['GH_TOKEN'], 'Content-Type':'application/json'},
                  data=None if body is None else json.dumps(body).encode(), method=method)
    with urlopen(req, timeout=40) as response:
        return None if response.status==204 else json.load(response)

def read(path):
    return json.loads(Path(path).read_text(encoding='utf-8-sig'))

def output(**values):
    with open(os.environ['GITHUB_OUTPUT'], 'a', encoding='utf8') as f:
        for key, value in values.items():
            print(f'{key}={value}', file=f)

def validate(approval, run):
    require(approval.get('publish') is True and type(approval.get('run')) is int
            and approval['run'] > 0 and re.fullmatch('[a-f0-9]{40}',approval.get('sha','')), 'Invalid approval')
    require(run['id']==approval['run'] and run['head_sha']==approval['sha']
            and run['path']=='.github/workflows/rosavio-feature-tests.yml'
            and run['head_repository']['full_name']==REPO and run['event']=='push'
            and run['run_attempt']==1, 'Wrong qualification or repeated attempt')
    if run['status']!='completed':
        return False
    require(run['conclusion']=='success','Qualification failed')
    return True

def gate():
    if not Path(APPROVAL).exists():
        print('No publication authorized')
        return
    a=read(APPROVAL)
    if os.environ['GITHUB_EVENT_NAME']=='workflow_run' and read(os.environ['GITHUB_EVENT_PATH'])['workflow_run']['id']!=a['run']:
        print('Unrelated qualification')
        return
    require(type(a['run']) is int,'Invalid run')
    rid=a['run']
    path=f'actions/runs/{rid}'
    if not validate(a,api(path)):
        print('Waiting for completion event')
        return
    if consumed(a['sha']):
        print('Already reserved')
        return
    jobs=api(path+'/jobs?per_page=100')
    require(jobs['total_count']==2 and {j['name'] for j in jobs['jobs']}=={'windows','linux-flatpak'}
            and all(j['conclusion']=='success' and j['steps'] and all(s['conclusion']=='success' for s in j['steps']) for j in jobs['jobs']), 'Incomplete qualification')
    artifacts=api(path+'/artifacts?per_page=100')
    # Only the two named reports can authorize promotion. A temporary
    # compiler snapshot is never a release input or qualification report.
    reports=[x for x in artifacts['artifacts'] if not re.fullmatch(r'rv-package-[0-9a-f]{64}',x['name'])]
    require(artifacts['total_count']==len(artifacts['artifacts'])<=4 and len(reports)==2
            and {x['name'] for x in reports if not x['expired']}==
            {f'rosavio-feature-{key}-{rid}' for key in ('windows','linux-flatpak')}, 'Missing qualification artifacts')
    subprocess.run(['git','merge-base','--is-ancestor',a['sha'],'HEAD'],check=True)
    changed=subprocess.check_output(['git','diff','--name-only',a['sha'],'HEAD'],text=True).splitlines()
    require(all(p==APPROVAL or p.startswith('docs/') for p in changed),'Product or checks changed after qualification')
    output(run=rid,sha=a['sha'])

def confirm(root):
    root=Path(root)
    ids={}
    languages=sorted(read('scripts/requested-languages.json')['locales'])
    for platform,folder in [('windows',root/'win'),('linux',root/'unix/unix-results/linux-x64/release')]:
        release=read(folder/'release.json')
        update=read(folder/'local-update-test.json')
        build=release['buildID']
        require(re.fullmatch('[0-9]{14}',build) and update['after']['buildID']==build and
                update['passed'] is True and update.get('signatureVerificationDisabled',False) is False
                and release['signatureVerified'] is True, 'Invalid signed local update')
        ids[platform]=build
        if platform=='windows':
            version=release['appVersion']
        require(release['appVersion']==version and re.fullmatch(r'[0-9]+(?:\.[0-9]+){1,2}',version),'Version mismatch')
    flat=read(root/'unix/flatpak-results/report.json')
    deb=read(root/'unix/deb-results/report.json')
    require(flat['passed'] is True and flat['signedLocalFlatpakUpdatePassed'] is True and
            flat['newBuildID']==ids['linux']==deb['buildID'] and deb['version']==version and
            deb['passed'] is True and deb['aptSimulation'] is True and deb['embeddedAAC'] is True,'Flatpak or DEB failed')
    for report in [deb,read(root/'unix/flatpak-profile-tests/locales/report.json'),read(root/'unix/unix-results/linux-x64/updated-locale-check/report.json')]:
        require(report['passed'] is True and sorted(x['locale'] for x in report['languages'])==languages,'Language checks incomplete')
    output(version=version,**ids)

def reserve():
    import xml.etree.ElementTree as ET
    a=read(APPROVAL)
    require(a['publish'] is True and str(a['run'])==os.environ['QUALIFICATION'] and os.environ['GITHUB_RUN_ATTEMPT']=='1','Invalid reservation')
    require(api('commits/main')['sha']==os.environ['GITHUB_SHA'],'Main changed')
    require(validate(a,api('actions/runs/'+str(a['run']))),'Qualification not complete')
    for platform,tag in [('windows','latest'),('linux','rosavio-linux-x64-latest')]:
        name='rosavio-'+('win64' if platform=='windows' else 'linux-x64')+'-update.xml'
        target='latest/download/' if tag=='latest' else 'download/'+tag+'/'
        with urlopen('https://github.com/'+REPO+'/releases/'+target+name,timeout=45) as f:
            current=ET.fromstring(f.read()).find('update').attrib
        require(re.fullmatch('[0-9]{14}',current['buildID']) and current['appVersion']==os.environ['APP_VERSION'] and current['buildID']<os.environ[platform.upper()+'_BUILD'],'Not a newer same-version feature update')
    # One state branch, one immutable create per authorized source. Never retry a write.
    try:
        api('git/ref/heads/'+STATE)
    except HTTPError as e:
        if e.code!=404: raise
        api('git/refs',{'ref':'refs/heads/'+STATE,'sha':os.environ['GITHUB_SHA']})
    data=json.dumps(dict(a,publication=os.environ['GITHUB_RUN_ID'])).encode()
    api('contents/reservations/'+a['sha']+'.json',{'message':'Reserve qualified Rosavio publication '+str(a['run']),
        'branch':STATE,'content':base64.b64encode(data).decode()},'PUT')


def consumed(sha):
    try:
        api('contents/reservations/'+sha+'.json?ref='+STATE)
    except HTTPError as e:
        if e.code==404:
            return False
        raise
    return True

def derivatives():
    require(os.environ['GITHUB_RUN_ATTEMPT']=='1','Repeated attempt')
    for workflow in ('rosavio-flatpak-automatic.yml','rosavio-deb.yml'):
        path='actions/workflows/'+workflow
        for status in ('queued','in_progress','pending','requested','waiting'):
            require(api(path+'/runs?status='+status+'&per_page=1')['total_count']==0, 'Active '+workflow)
        api(path+'/dispatches',{'ref':'main'})


if __name__=='__main__':
    if sys.argv[1]=='confirm':
        confirm(sys.argv[2])
    else:
        require(os.environ['GITHUB_REPOSITORY']==REPO and os.environ['GITHUB_REF']=='refs/heads/main','Only main')
        if sys.argv[1]=='gate':
            gate()
        elif sys.argv[1]=='reserve':
            reserve()
        elif sys.argv[1]=='derivatives':
            derivatives()
        else:
            raise SystemExit('Unknown operation')
