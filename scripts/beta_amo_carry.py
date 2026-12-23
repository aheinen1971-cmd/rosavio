"""Carry the AMO compatibility fix into the next Beta, without dispatching."""
from beta_plus_handoff import head, verify, MARK, NEXT, LINUX, WIN, PREREQS

FIX = ("3f80ea258c3ea0fbcff7785971faaacc31fb025d",
       "da5981e3c9aa88802c669907053968e6e5920d4b")
BASE = (NEXT, LINUX)
PREP = ("prepared/beta-amo-win", "prepared/beta-amo-linux")


def plan(c):
    heads = tuple(head(c, spec[2]) for spec in PREREQS)
    if heads == FIX:
        return "included", ()
    if heads[0] == WIN or head(c, MARK+"-started") != NEXT:
        return "waiting for Windows Plus", ()
    if any(v not in (BASE[i], FIX[i]) for i,v in enumerate(heads)):
        return "source changed", ()
    if head(c, "rosavio-beta-watch-state"):
        return "check version reservation", ()
    changes = []
    for i, (_, _, branch, *assets) in enumerate(PREREQS):
        if heads[i] == FIX[i]:
            continue
        if head(c, PREP[i]) != FIX[i]:
            return "prepared source changed", ()
        runs = c.pages("actions/runs?branch="+branch.replace("/", "%2F"), "workflow_runs")
        if not runs or any(r["status"] != "completed" for r in runs):
            return "pending "+branch, ()
        file = ".github/workflows/rosavio-"+("windows","linux")[i]+"-beta.yml"
        matches = [r for r in runs if r["head_sha"] == BASE[i] and r["path"] == file
                   and r["conclusion"] == "success"]
        if len(matches) != 1 or (i == 1 and matches[0]["id"] != 51383073223):
            return "missing release proof "+branch, ()
        if verify(c, (matches[0]["id"], BASE[i], branch, *assets)) != "ready":
            return "unverified "+branch, ()
        changes.append((branch, FIX[i]))
    return "ready", tuple(changes)


def carry(c, apply=False):
    state, changes = plan(c)
    if not apply or not changes:
        return state
    if plan(c) != (state, changes):
        return "changed"
    for branch, sha in changes:
        # GITHUB_TOKEN does not fire push workflows. Both commits also have
        # [skip ci]. No dispatch, release, tag or feed update here.
        c.api("git/refs/heads/"+branch, "PATCH", {"sha":sha, "force":False})
        if head(c, branch) != sha:
            raise ValueError("Unconfirmed AMO revision on "+branch)
    return "included"
