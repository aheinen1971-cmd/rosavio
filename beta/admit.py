"""Consume an automatic Beta reservation once, before allocating Windows."""
import base64, json, os, urllib.request
from proof26 import recovered
from release import api, previous, version

STATE = "rosavio-beta-watch-state"

HANDOFF = "rosavio-next26-win-51938733291"
PRIOR = "80ada2479b2f919444dd99e3c54d2cf2f95815e6"


def consume_video_finder(sha):
    # This is a separate, one-use same-version authorization. No regular
    # Firefox reservation can authorize it, or be consumed by it.
    for ref in ("prepared/next26-windows", HANDOFF+"-reserved", "beta/windows"):
        if api("git/ref/heads/"+ref)["object"]["sha"] != sha:
            raise ValueError("Unexpected handoff revision")
    old = previous()
    if not old or old["version"] != "162.0.2":
        raise ValueError("Wrong previous Beta version")
    rel = api("releases/tags/rosavio-beta-win64-"+old["id"])
    if rel["target_commitish"] != PRIOR or rel["draft"] or not rel["prerelease"]:
        raise ValueError("Unexpected previous Beta release")
    for branch, revision in (("beta/windows", PRIOR),
                             ("beta/linux-x64", "27da71a7e5acfc4e2ae5da891daa495f4c6d0fb0")):
        runs = api("actions/runs?head_sha="+revision+"&branch="+branch.replace("/", "%2F"))["workflow_runs"]
        result, = [r for r in runs if r["head_branch"]==branch and r["id"]==(51938733291 if branch=="beta/windows" else 51938750448) and
                   r["path"]==".github/workflows/rosavio-"+("windows" if branch=="beta/windows" else "linux")+"-beta.yml"]
        expected="success" if branch=="beta/windows" else "failure"
        if branch=="beta/linux-x64": recovered(api)
        if (result["head_sha"], result["run_attempt"], result["status"], result["conclusion"]) != (revision, 1, "completed", expected):
            raise ValueError("Prior Beta checks not complete")
    # POST cannot overwrite an existing ref. Even a replay stops before Windows.
    api("git/refs", {"ref":"refs/heads/"+HANDOFF+"-started","sha":sha}, "POST")


def admit(target, source, sha, run):
    version(target)
    if source!=sha or api("git/ref/heads/beta/windows")["object"]["sha"]!=sha:
        raise ValueError("Beta branch changed")
    if target=="162.0.2":
        with urllib.request.urlopen("https://product-details.mozilla.org/1.0/firefox_versions.json",timeout=25) as r:
            if json.load(r)["LATEST_FIREFOX_VERSION"]!=target:
                raise ValueError("Firefox version changed")
        return consume_video_finder(sha)
    reservation=api(f"contents/versions/{target}.json?ref="+STATE)
    if json.loads(base64.b64decode(reservation["content"]))!={"firefox":target,"source":sha}:
        raise ValueError("Unexpected reservation")
    old=previous()
    if not old or version(old["version"]+".0" if old["version"].count(".")==1 else old["version"])>=version(target+".0" if target.count(".")==1 else target):
        raise ValueError("Not a new stable Firefox")
    with urllib.request.urlopen("https://product-details.mozilla.org/1.0/firefox_versions.json",timeout=25) as r:
        if json.load(r)["LATEST_FIREFOX_VERSION"]!=target:
            raise ValueError("Firefox version changed")
    api(f"contents/started/{target}.json",{"branch":STATE,"message":"Start Windows Beta "+target,
        "content":base64.b64encode(json.dumps({"run":run,"source":sha}).encode()).decode()},"PUT")

if __name__=="__main__":
    admit(*(os.environ[k] for k in ("BETA_VERSION","BETA_SOURCE","GITHUB_SHA","GITHUB_RUN_ID")))
