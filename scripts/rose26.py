"""One-time, source-only Beta handoff. No dispatch or release permissions."""
import os, time
from beta_watch import Client, REPO
from beta_plus_handoff import verify, head, PREREQS

PAIRS = [
    (51961467728, "96a6d0dde002db6875302720660d38b8e2ae14c5", "beta/windows",
     "prepared/rose26-windows", "a9a92a90aa2b6f2b32cfae91f08c5d537b854efc"),
    (51990980739, "d8319a244b8e3c0ee59fbda1c5944cc06fa59244", "beta/linux-x64",
     "prepared/rose26-linux", "1fab015be3a365e3d5b96d9cf05c9db1e4c859b0"),
]

def require(ok, message):
    if not ok:
        raise ValueError(message)

def ready(c):
    for i in (1, 0):
        num, old, branch, prepared, new = PAIRS[i]
        state = verify(c, (num,old,*PREREQS[i][2:]))
        if state == 'waiting':
            return False
        require(state == 'ready', 'Release prerequisite failed: '+branch)
        require(head(c,branch) in (old,new) and head(c,prepared)==new, 'Source changed')
        diff=c.api('compare/'+old+'...'+new)
        require(diff['status']=='ahead' and diff['merge_base_commit']['sha']==old and
                0<len(diff['files'])<300 and all(f['filename'].startswith('beta/') for f in diff['files']),
                'Non-Beta changes')
        for status in ('queued','in_progress','waiting','pending','requested'):
            if c.api('actions/runs?branch='+branch.replace('/','%2F')+'&status='+status+'&per_page=1')['total_count']:
                return False
    return True

def apply(c):
    if not ready(c):
        return False
    for _,old,branch,prepared,new in reversed(PAIRS):
        current=head(c,branch)
        if current==new:
            continue
        require(current==old and head(c,prepared)==new,'Branch changed')
        c.api('git/refs/heads/'+branch,'PATCH',{'sha':new,'force':False})
        require(head(c,branch)==new,'Source verification failed')
        print('Updated source only:',branch,new,flush=True)
    return True

if __name__=='__main__':
    require(os.environ.get('GITHUB_REPOSITORY')==REPO and os.environ.get('GITHUB_RUN_ATTEMPT')=='1'
            and os.environ.get('GITHUB_REF')=='refs/heads/prepared/rose26-gate'
            and os.environ.get('GITHUB_EVENT_NAME')=='push','Unexpected event')
    c=Client()
    for i in range(66):
        run=c.api('actions/runs/51990980739')
        if run['status']=='completed' and apply(c):
            break
        print('Waiting for Linux release and idle Beta branches',i,flush=True)
        time.sleep(300)
    else:
        raise TimeoutError('No verified handoff')
