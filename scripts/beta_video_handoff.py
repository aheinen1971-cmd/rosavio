"""One-shot Beta Video Finder transfers on the existing serialized release watch."""
from beta_plus_handoff import head, verify, VERSION
from beta_ai_handoff import PREREQS, NEXT as WIN_BASE, LINUX as LIN_BASE

LIN = "72de0a4ade35face2b836cd4671c5375ba10d09b"
WIN = "d64f71c3abd43e2bf19c0fa53caf9f5dfded512d"
L = ("linux","beta/linux-x64",LIN_BASE,LIN)
W = ("windows","beta/windows",WIN_BASE,WIN)


def runs(c, item, sha=None):
    platform, branch, _, _ = item
    query = "actions/workflows/rosavio-"+platform+"-beta.yml/runs?branch="+branch.replace("/", "%2F")
    if sha:
        query += "&head_sha="+sha
    return c.pages(query, "workflow_runs")


NEXT_W=("windows","beta/windows","80ada2479b2f919444dd99e3c54d2cf2f95815e6","96a6d0dde002db6875302720660d38b8e2ae14c5")
NEXT_L=("linux","beta/linux-x64","27da71a7e5acfc4e2ae5da891daa495f4c6d0fb0","50dad74ad759a2e232392edbef2a5b24b5a0f84d")

EIGHT_W=("windows","beta/windows","85a0df4dfec58c51d726818f360dfebe562bbd7f","0884fbbf6debdc4b300992a4af9814112573f5c0")
EIGHT_L=("linux","beta/linux-x64","38465fafa06d9923fc2741ae394b4cea3b1d4a48","a96649c16d8fefaee3c4967de698b41c781bca73")

ATELIER_W=("windows","beta/windows","5eb444b872d2c9a0c012df7836d49ecac5391225","e9215a5156739e7598318d77d53065e68edffb60")
ATELIER_L=("linux","beta/linux-x64","13d1523223d66a5aa58bdf7e9e56496039dfb005","804b985dff8cf94afe40e89d8e7147629d8acfd5")

def transfer(c, current, item, previous, apply):
    platform, branch, base, candidate = item
    marker = "rosavio-vf-"+("win" if item == W else "linux")+"-51655208764"
    prep = "prepared/vf24-"+platform
    if item in (UI_W,UI_L):
        marker = "rosavio-modern-"+("win" if item == UI_W else "linux")+"-51722350733"
        prep = "prepared/modern25-"+platform
    if item == RADEON:
        marker = "rosavio-radeon-linux-51782885869"
        prep = "prepared/radeon25-api-linux"
    if item in (BLUE_W, BLUE_L):
        marker = "rosavio-blue8-"+("win" if item == BLUE_W else "linux")+"-51779344427"
        prep = "prepared/blue8-"+platform
    if item in (NEXT_W,NEXT_L):
        marker = "rosavio-next26-"+("win" if item == NEXT_W else "linux")+"-51938733291"
        prep = "prepared/next26-"+platform
    if item in (EIGHT_W,EIGHT_L):
        marker = "rosavio-eight27-"+("win" if item == EIGHT_W else "linux")+"-52032059772"
        prep = "prepared/eight27-"+platform
    if item in (ATELIER_W,ATELIER_L):
        marker = "rosavio-atelier27-"+("win" if item == ATELIER_W else "linux")+"-52094848135"
        prep = "prepared/atelier27-"+platform
    if head(c,marker+"-started"):
        return "consumed"
    if head(c,marker+"-reserved"):
        return "reserved"
    def safe(expected):
        history = runs(c,item)
        return (head(c,branch)==expected and head(c,prep)==candidate and
                history and history[0]["id"]==previous and history[0]["head_sha"]==base and
                history[0]["conclusion"]==("failure" if item in (RADEON,NEXT_L) else "success") and history[0]["run_attempt"]==1 and
                all(r["status"]=="completed" for r in history) and not runs(c,item,candidate)
                and not head(c,"rosavio-beta-watch-state") and current()==VERSION)
    if not safe(base) or any(r["target_commitish"]==candidate for r in c.pages("releases")):
        return "blocked"
    if not apply:
        return "ready"
    c.api("git/refs","POST",{"ref":"refs/heads/"+marker+"-reserved","sha":candidate})
    if not safe(base):
        raise ValueError("Beta changed after reservation")
    c.api("git/refs/heads/"+branch,"PATCH",{"sha":candidate,"force":False})
    if not safe(candidate):
        raise ValueError("Unexpected Beta run or changed release")
    inputs={"source":candidate}
    if platform == "windows":
        inputs["firefox"]=VERSION
    c.api("actions/workflows/rosavio-"+platform+"-beta.yml/dispatches","POST",{"ref":branch,"inputs":inputs})
    return "dispatched"


def handoff(c,current,apply=False):
    if head(c,"rosavio-vf-win-51655208764-started"):
        return "consumed"
    if head(c,W[1])!=WIN_BASE or head(c,L[1]) not in (LIN_BASE,LIN):
        return "waiting for previous transfers"
    prior=runs(c,W,WIN_BASE)
    if len(prior)!=1 or prior[0]["run_attempt"]!=1:
        return "waiting for Windows"
    win=prior[0]
    if head(c,L[1])==LIN_BASE:
        if verify(c,PREREQS[1])!="ready":
            return "waiting for Linux release"
        if win["status"]!="completed":
            if not any(j["name"]=="windows" and j["status"]=="in_progress"
                       for j in c.pages("actions/runs/"+str(win["id"])+"/jobs","jobs")):
                return "waiting for Windows build"
            if verify(c,PREREQS[0])!="ready":
                return "waiting for prior release"
        elif verify(c,(win["id"],WIN_BASE,*PREREQS[0][2:]))!="ready":
            return "previous Windows failed"
        return transfer(c,current,L,PREREQS[1][0],apply)
    linux=runs(c,L,LIN)
    if len(linux)!=1 or win["status"]!="completed" or linux[0]["status"]!="completed":
        return "waiting for both releases"
    for row, sha, spec in ((win,WIN_BASE,PREREQS[0]),(linux[0],LIN,PREREQS[1])):
        result=verify(c,(row["id"],sha,*spec[2:]))
        if result!="ready":
            return result
    return transfer(c,current,W,win["id"],apply)

WIN_UI_BASE = "e9035fb44e46680e52a7da65b9a1ba8d76f43a03"
LIN_UI_BASE = "921b9a3b82d5ed88d9f12a22950cbb5085eac824"
UI_W = ("windows",W[1],WIN_UI_BASE,"f0f8adec6ffbf0838738f463a844ab4d31b59e5b")
UI_L = ("linux",L[1],LIN_UI_BASE,"f8e721a20c07ae6fb999eca8b1ee3017845976e2")


def ui_handoff(c,current,apply=False):
    if all(head(c,"rosavio-modern-"+p+"-51722350733-started")==item[3]
           for p,item in (("win",UI_W),("linux",UI_L))):
        return "consumed"
    if current()!=VERSION:
        return "version changed"
    # Both original feeds must still be verified. A completed new Windows
    # package can also be the predecessor when Linux starts later.
    if verify(c,(51722366962,LIN_UI_BASE,*PREREQS[1][2:]))!="ready":
        return "waiting for Linux"
    windows = head(c,W[1])
    if windows == WIN_UI_BASE:
        if head(c,L[1])!=LIN_UI_BASE or verify(c,(51722350733,WIN_UI_BASE,*PREREQS[0][2:]))!="ready":
            return "waiting for Windows"
        result=transfer(c,current,UI_W,51722350733,apply)
        if result!="dispatched" and result!="ready":
            return result
    elif windows == UI_W[3]:
        if head(c,"rosavio-modern-win-51722350733-started")!=windows:
            return "reserved"
        row=runs(c,W,windows)
        if len(row)!=1 or row[0]["run_attempt"]!=1:
            return "waiting"
        if row[0]["status"]=="completed":
            if verify(c,(row[0]["id"],windows,*PREREQS[0][2:]))!="ready":
                return "Windows failed"
    else:
        return "branch changed"
    return transfer(c,current,UI_L,51722366962,apply)

RADEON = ("linux", L[1], "30c6ad53cbb0f784758515c7fdfd5614daf9a3d2", "d2398ed6ae230d2d234c9aa49408504e8fa70661")

def radeon_handoff(c,current,apply=False):
    if head(c,"rosavio-radeon-linux-51782885869-started"):
        return "consumed"
    if head(c,"rosavio-radeon-linux-51779361523-started")!=RADEON[2]:
        return "waiting"
    if verify(c,(51722366962,LIN_UI_BASE,*PREREQS[1][2:]))!="ready":
        return "missing previous Linux proof"
    return transfer(c,current,RADEON,51782885869,apply)

BLUE_W = ("windows", W[1], UI_W[3], "bcefd7b59f09edbb27a297f81181ae4759511928")
BLUE_L = ("linux", L[1], RADEON[3], "a5ffed348c217aa47964e9e7b9415b33086460f5")


def blue8_handoff(c, current, apply=False):
    """Use only the two approved revisions; never replay a reserved request."""
    if all(head(c,"rosavio-blue8-"+name+"-51779344427-started")==item[3]
           for name,item in (("win",BLUE_W),("linux",BLUE_L))):
        return "consumed"
    if current()!=VERSION or head(c,L[1])!=BLUE_L[2]:
        return "waiting"
    if verify(c,(51783579175,BLUE_L[2],*PREREQS[1][2:]))!="ready":
        return "waiting for Linux"
    windows=head(c,W[1])
    if windows==BLUE_W[2]:
        if verify(c,(51779344427,windows,*PREREQS[0][2:]))!="ready":
            return "waiting for Windows"
        if transfer(c,current,BLUE_L,51783579175,False)!="ready":
            return "blocked"
        result=transfer(c,current,BLUE_W,51779344427,apply)
        if result not in ("ready","dispatched"):
            return result
    elif windows==BLUE_W[3]:
        if head(c,"rosavio-blue8-win-51779344427-started")!=windows:
            return "reserved"
        rows=runs(c,W,windows)
        if len(rows)!=1 or rows[0]["run_attempt"]!=1:
            return "waiting"
        if rows[0]["status"]=="completed" and verify(c,(rows[0]["id"],windows,*PREREQS[0][2:]))!="ready":
            return "Windows failed"
    else:
        return "branch changed"
    return transfer(c,current,BLUE_L,51783579175,apply)
