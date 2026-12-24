"""One authorized Windows assistant handoff, after both earlier Beta packages."""
from beta_plus_handoff import head, verify, REF, FILE, VERSION

WIN = "5bfb4354643aae7c083597530e657f6b676aea4e"
LINUX = "24f1a93dc7a8e225c30c1885ef501cb520cc8051"
NEXT = "b6863ea70e4d1c52a8e0b270b89f168bbb694c08"
MARK = "rosavio-ai-51614557296"
REPO = "aheinen1971-cmd/rosavio"
PREREQS = (
    (51569738531, "681509e10523dac9d93328efc32695030bf3ace1", REF, "rosavio-beta-feed", "win64", "Rosavio-Beta-Setup.exe"),
    (51632589217, LINUX, "beta/linux-x64", "rosavio-linux-beta-feed", "linux-x64", "Rosavio-Beta-Linux-x64.tar.xz"),
)


def idle(c):
    runs = c.pages("actions/workflows/"+FILE+"/runs?branch=beta%2Fwindows","workflow_runs")
    return (bool(runs) and runs[0]["id"]==51614557296 and
            runs[0]["head_sha"]==WIN and runs[0]["conclusion"]=="failure" and
            runs[0]["run_attempt"]==1 and
            all(r["status"]=="completed" for r in runs) and
            not c.pages("actions/runs?head_sha="+NEXT+"&branch=beta%2Fwindows","workflow_runs"))


def handoff(c, current, apply=False):
    if head(c,MARK+"-started"):
        return "consumed"
    if head(c,MARK+"-reserved"):
        return "reserved"
    if head(c,REF)!=WIN or head(c,"prepared/beta-ai-windows")!=NEXT:
        return "different revision"
    for spec in PREREQS:
        state = verify(c,spec)
        if state!="ready":
            return state+" "+str(spec[0])
    if (current()!=VERSION or head(c,"rosavio-beta-watch-state") or not idle(c)
        or any(r["target_commitish"]==NEXT for r in c.pages("releases"))
        or c.pages("actions/artifacts?name=rosavio-beta-"+NEXT+"-1","artifacts")):
        return "blocked"
    if not apply:
        return "ready"
    if head(c,REF)!=WIN or head(c,"prepared/beta-ai-windows")!=NEXT or not idle(c) or current()!=VERSION:
        return "changed"
    # The unique ref is created before either write. A timeout is never retried.
    c.api("git/refs","POST",{"ref":"refs/heads/"+MARK+"-reserved","sha":NEXT})
    if head(c,REF)!=WIN or not idle(c):
        raise ValueError("Changed after reservation")
    # GITHUB_TOKEN ref updates do not trigger a push build. The workflow file
    # itself is identical to the previous Windows revision.
    c.api("git/refs/heads/"+REF,"PATCH",{"sha":NEXT,"force":False})
    if head(c,REF)!=NEXT or not idle(c):
        raise ValueError("Unexpected automatic run or branch")
    c.api("actions/workflows/"+FILE+"/dispatches","POST",
          {"ref":REF,"inputs":{"firefox":VERSION,"source":NEXT}})
    return "dispatched"
