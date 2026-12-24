"""Single Linux Studio transfer, under the shared Beta watch concurrency group."""
from beta_plus_handoff import head, verify, VERSION, REPO
from beta_ai_handoff import LINUX, PREREQS, NEXT as WINDOWS
REF = "beta/linux-x64"
FILE = "rosavio-linux-beta.yml"
PREP = "prepared/beta-studio-linux24"
MARK = "rosavio-studio-linux-51632589217"
NEXT = "b58207d140db05d97e01070f4ccaad4658173bbf"


def idle(c):
    runs = c.pages("actions/workflows/"+FILE+"/runs?branch=beta%2Flinux-x64","workflow_runs")
    return (bool(runs) and runs[0]["id"]==51632589217 and
            runs[0]["head_sha"]==LINUX and runs[0]["conclusion"]=="success" and
            runs[0]["run_attempt"]==1 and all(r["status"]=="completed" for r in runs)
            and not c.pages("actions/runs?head_sha="+NEXT+"&branch=beta%2Flinux-x64","workflow_runs"))


def handoff(c,current,apply=False):
    # The replacement Linux run already includes Studio. Never dispatch it twice.
    if head(c,REF)==LINUX and head(c,PREP)==LINUX:
        return "consumed"
    if head(c,MARK+"-started"):
        return "consumed"
    if head(c,MARK+"-reserved"):
        return "reserved"
    if head(c,REF)!=LINUX or head(c,PREP)!=NEXT:
        return "different revision"
    state=verify(c,PREREQS[1])
    if state!="ready":
        return state
    # Windows may have completed its corrected package before this check.
    win=PREREQS[0]
    if head(c,"beta/windows")==WINDOWS:
        runs=c.pages("actions/workflows/rosavio-windows-beta.yml/runs?head_sha="+WINDOWS+"&branch=beta%2Fwindows","workflow_runs")
        if len(runs)==1 and runs[0]["conclusion"]=="success":
            win=(runs[0]["id"],WINDOWS,*win[2:])
    if verify(c,win)!="ready" or current()!=VERSION or head(c,"rosavio-beta-watch-state") or not idle(c):
        return "blocked"
    if any(r["target_commitish"]==NEXT for r in c.pages("releases")):
        return "already released"
    if not apply:
        return "ready"
    if head(c,REF)!=LINUX or head(c,PREP)!=NEXT or not idle(c) or current()!=VERSION:
        return "changed"
    c.api("git/refs","POST",{"ref":"refs/heads/"+MARK+"-reserved","sha":NEXT})
    if head(c,REF)!=LINUX or not idle(c):
        raise ValueError("Linux changed after reservation")
    c.api("git/refs/heads/"+REF,"PATCH",{"sha":NEXT,"force":False})
    if head(c,REF)!=NEXT or not idle(c):
        raise ValueError("Unexpected Linux run or branch")
    c.api("actions/workflows/"+FILE+"/dispatches","POST",{"ref":REF,"inputs":{"source":NEXT}})
    return "dispatched"
