"""Consume an automatic Beta reservation once, before allocating Windows."""
import base64, json, os, urllib.request
from release import api, previous, version

STATE = "rosavio-beta-watch-state"

def admit(target, source, sha, run):
    version(target)
    if source!=sha or api("git/ref/heads/beta/windows")["object"]["sha"]!=sha:
        raise ValueError("Beta branch changed")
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
