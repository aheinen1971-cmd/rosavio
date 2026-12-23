"""Carry the AMO compatibility fix into the next Beta, without dispatching."""
from beta_plus_handoff import head, verify, MARK, NEXT, LINUX, WIN, PREREQS

FIX = ("d5cf63284db9e177b3377ce713831affef212c26",
       "17cdc80d2d6b9760634906f73d838f311d756518")
RETRY = "39aa9b4afad5072f74613d299a0c7588e69382d0"
RETRY_RUN = 51448918954
BASE = (NEXT, LINUX)
PREP = ("prepared/beta-amo-win", "prepared/beta-amo-linux")


def plan(c):
    heads = tuple(head(c, spec[2]) for spec in PREREQS)
    if heads[0] == RETRY:
        # Windows already includes the AMO change. Never rewind it. Require
        # this exact replacement run and its public feed before Linux carry.
        if heads[1] == FIX[1]:
            return "included", ()
        if head(c, MARK+"-started") != NEXT:
            return "unexpected handoff", ()
        proof = (RETRY_RUN, RETRY, *PREREQS[0][2:])
        if verify(c, proof) != "ready" or head(c, PREREQS[0][2]) != RETRY:
            return "waiting for corrected Windows Beta", ()
        heads = (FIX[0], heads[1])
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
