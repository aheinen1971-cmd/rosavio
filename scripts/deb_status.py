"""Read the signed APT index, counters and GitHub phases. No package downloads."""
from deb_website import LINK,verified_link

PHASES=('Skip unchanged Linux releases','Repackage verified Linux archive and check installation',
        'Sign only the APT index','Publish and verify signed index and immutable package')
ROOT='https://github.com/aheinen1971-cmd/rosavio'
LABEL='DEB'
def counts(assets,build):
    packages={}
    for asset in assets:
        match=LINK.fullmatch(asset['browser_download_url'])
        if not match or match[2]>build or asset.get('state')!='uploaded':
            continue
        n=asset.get('download_count')
        if type(n)!=int or n<0 or match[2] in packages:
            raise ValueError('Ambiguous DEB count')
        packages[match[2]]=n
    return dict(current=packages[build],total=sum(packages.values()))

def progress(version,build,linux,target,run,job):
    item=dict(label=LABEL,available=dict(version=version,build=build),version=version,
              url=ROOT+'/releases/tag/rosavio-deb-apt')
    state='gray'
    detail='Prüfung derzeit nicht möglich'
    phases=None
    if linux and linux['buildID']==build and linux['version']==version and target==version:
        state,detail='green','Geprüft und veröffentlicht'
        phases=['success']*4
    elif linux and linux['buildID']<=build and target!=version and linux['version']!=target:
        state,detail='yellow','Wartet auf Linux'
    elif linux and linux['buildID']>build:
        state,detail='yellow','Wartet auf automatischen Start'
        if run:
            item['url']=ROOT+'/actions/runs/'+str(int(run['id']))
            if run['status']=='in_progress':item['watchRun']=int(run['id'])
            raw={s['name']:s for s in job.get('steps',[])}
            phases=[raw.get(k,{}).get('conclusion') or raw.get(k,{}).get('status','pending') for k in PHASES]
            if run['conclusion'] in ('failure','timed_out','action_required','cancelled') or any(s in ('failure','timed_out') for s in phases):
                state,detail='red','Problem'
            elif run['status']=='completed':
                detail='Bau beendet – Veröffentlichung wird bestätigt'
            elif run['status']=='queued':
                detail='In Warteschlange'
            else:
                detail='Bau / Prüfungen laufen'
                item['liveStage']='preparing'
            if 'in_progress' in phases and run['status']!='completed' and state=='yellow':
                item['liveActive']=True
                item['liveStage']=['checking','preparing','testing','verifying'][phases.index('in_progress')]
                if job.get('started_at'):item['progressStart']=job['started_at']
    if state=='yellow' and 'liveStage' not in item:
        item['liveStage']={'Wartet auf Linux':'dependency','In Warteschlange':'queued',
                           'Bau beendet – Veröffentlichung wird bestätigt':'verifying'}.get(detail,'notStarted')
    if state=='yellow' and version!=target:item['version']=version+' → '+target
    done=(phases or []).count('success')
    percent=None if state=='gray' else 100 if state=='green' else min(done,3)*25
    item.update(state=state,detail=detail,progress={'percent':percent,
        'note':detail if state in ('green','gray') else f'{min(done,3)} von 4 Phasen abgeschlossen'})
    if phases:
        item['progress']['steps']=phases
        if 'progressStart' in item:item['progress']['startedAt']=item.pop('progressStart')
    return item

def collect(api,read,linux,target):
    release=api('releases/tags/rosavio-deb-apt')
    match=LINK.fullmatch(verified_link(release,read))
    version,build=match.groups()
    run=None
    job={}
    if linux and linux['buildID']>build:
        runs=api('actions/workflows/rosavio-deb.yml/runs?branch=main&per_page=10')['workflow_runs']
        published=linux['published_at']
        for r in runs:
            if r['created_at']<published or r['conclusion']=='skipped':continue
            jobs=api('actions/runs/'+str(r['id'])+'/jobs')['jobs']
            job=next((j for j in jobs if j['name']=='publish'),{})
            if r['conclusion']=='success' and any(s['name']==PHASES[1] and s['conclusion']=='skipped' for s in job.get('steps',[])):continue
            run=r
            break
    item=progress(version,build,linux,target,run,job)
    item['filename']=match[0].rsplit('/',1)[1]
    assets=release['assets']
    if len(assets)>=30:
        assets=[]
        for page in range(1,101):
            batch=api('releases/'+str(release['id'])+'/assets?per_page=100&page='+str(page))
            assets+=batch
            if len(batch)<100:break
        else:raise ValueError('Too many assets')
    item['downloads']=counts(assets,build)
    return item
