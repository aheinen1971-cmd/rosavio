"""Consume an automatic Beta reservation once, before allocating Windows."""
import base64, json, os, urllib.request
from release import api, previous, version

STATE = "rosavio-beta-watch-state"

HANDOFF = "rosavio-plus-51361747926"
PRIOR = "b543272b9431eb46bc46aeef1cbabf6e02adfd16"


def consume_plus(sha):
    # This is a separate, one-use same-version authorization. No regular
    # Firefox reservation can authorize it, or be consumed by it.
    for ref in ("prepared/beta-plus-windows", HANDOFF+"-reserved", "beta/windows"):
        if api("git/ref/heads/"+ref)["object"]["sha"] != sha:
            raise ValueError("Unexpected handoff revision")
    old = previous()
    if not old or old["version"] != "162.0.2":
        raise ValueError("Wrong previous Beta version")
    rel = api("releases/tags/rosavio-beta-win64-"+old["id"])
    if rel["target_commitish"] != PRIOR or rel["draft"] or not rel["prerelease"]:
        raise ValueError("Unexpected previous Beta release")
    for run_id, source in [("51361747926", PRIOR),
                           ("51383073223", "e0a32fdc32c3931eaaae314605348e254b869756")]:
        result = api("actions/runs/"+run_id)
        if (result["head_sha"], result["run_attempt"], result["status"], result["conclusion"]) != (source, 1, "completed", "success"):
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
        return consume_plus(sha)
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
