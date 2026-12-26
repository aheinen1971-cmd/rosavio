"""One authorized same-version Beta update. Never retry a write."""
import base64
from xml.etree import ElementTree as ET

WIN = "b543272b9431eb46bc46aeef1cbabf6e02adfd16"
LINUX = "e0a32fdc32c3931eaaae314605348e254b869756"
NEXT = "a69086546de89497952de8b4b863389990b74b24"
REPO = "aheinen1971-cmd/rosavio"
MARK = "rosavio-plus-51361747926"
REF = "beta/windows"
FILE = "rosavio-windows-beta.yml"
VERSION = "162.0.2"
PREREQS = (
    # The latest attempted Windows package failed before signing. Test all
    # changes together against the last actual public, verified installation.
    (51204740363, "eeaff3899a5b2d7b70f9a5e2b4d6ab7085d0a287", REF, "rosavio-beta-feed", "win64", "Rosavio-Beta-Setup.exe"),
    (51383073223, LINUX, "beta/linux-x64", "rosavio-linux-beta-feed", "linux-x64", "Rosavio-Beta-Linux-x64.tar.xz"),
)


def head(c, branch):
    obj = c.api("git/ref/heads/"+branch, missing=True)
    return obj["object"]["sha"] if obj else None


def verify(c, spec):
    number, sha, branch, feed, platform, package = spec
    path = "actions/runs/"+str(number)
    run = c.api(path)
    if (run["head_repository"]["full_name"],run["head_sha"],run["head_branch"],run["run_attempt"]) != (REPO,sha,branch,1):
        raise ValueError("Unexpected prerequisite revision")
    if run["status"] != "completed":
        return "waiting"
    recovery = number==51938750448 and sha=="27da71a7e5acfc4e2ae5da891daa495f4c6d0fb0" and branch=="beta/linux-x64"
    if recovery:
        from proof26 import recovered
        recovered(c.api)
    if run["conclusion"] != ("failure" if recovery else "success"):
        return "failed"
    jobs = c.pages(path+"/jobs","jobs")
    if len(jobs)<3 or not all(j["conclusion"]==("failure" if recovery and j["id"]==160620516019 else "success") and j["head_sha"]==sha for j in jobs):
        raise ValueError("Incomplete package proof")
    stem = "rosavio-beta-"+platform
    xml = c.api("contents/"+stem+".xml?ref="+feed)
    update, = ET.fromstring(base64.b64decode(xml["content"]))
    patch, = update
    tag = stem+"-"+update.attrib["buildID"]
    release = c.api("releases/tags/"+tag)
    if (update.attrib["appVersion"]!=VERSION or patch.attrib["URL"]!=
        f"https://github.com/{REPO}/releases/download/{tag}/{stem}.mar" or
        release["target_commitish"]!=sha or release["draft"] or not release["prerelease"]
        or not release["published_at"] or release["tag_name"]!=tag):
        raise ValueError("Beta feed or release mismatch")
    expected = {package,stem+".xml",stem+".mar","SHA256SUMS.txt","upstream.json"}
    if platform=="linux-x64":
        expected.add("checks.json")
    if not expected.issubset({a["name"] for a in release["assets"] if a["state"]=="uploaded" and a["size"]>0}):
        raise ValueError("Missing Beta release assets")
    return "ready"


def idle(c):
    runs = c.pages("actions/workflows/"+FILE+"/runs?branch=beta%2Fwindows","workflow_runs")
    return (bool(runs) and runs[0]["id"]==51361747926 and
            runs[0]["head_sha"]==WIN and runs[0]["conclusion"]=="failure" and
            runs[0]["run_attempt"]==1 and
            all(r["status"]=="completed" for r in runs) and
            not c.pages("actions/runs?head_sha="+NEXT+"&branch=beta%2Fwindows","workflow_runs"))


def handoff(c, current, apply=False):
    if head(c,MARK+"-started"):
        return "consumed"
    if head(c,MARK+"-reserved"):
        return "reserved"
    if head(c,REF)!=WIN or head(c,"prepared/beta-plus-windows")!=NEXT:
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
    if head(c,REF)!=WIN or head(c,"prepared/beta-plus-windows")!=NEXT or not idle(c) or current()!=VERSION:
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
