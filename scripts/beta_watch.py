"""Separate Windows Beta dispatch, using the existing status heartbeat."""
import base64, json, os, re, runpy, sys, urllib.request
from pathlib import Path
from xml.etree import ElementTree as ET

Client = runpy.run_path(str(Path(__file__).with_name("build-watchdog.py")))["Client"]
REPO = "aheinen1971-cmd/rosavio"
FILE = "rosavio-windows-beta.yml"
BRANCH = "beta/windows"
FEED = "rosavio-beta-feed"
PREFIX = "rosavio-beta-win64-"
STATE = "rosavio-beta-watch-state"

def version(v):
    if not re.fullmatch(r"[0-9]+\.[0-9]+(?:\.[0-9]+)?", v):
        raise ValueError("Invalid stable version")
    return tuple(map(int, (v+".0").split(".")[:3]))

def stable():
    with urllib.request.urlopen("https://product-details.mozilla.org/1.0/firefox_versions.json", timeout=25) as r:
        return json.load(r)["LATEST_FIREFOX_VERSION"]

def inventory(c, target):
    wanted = version(target)
    head = c.api("git/ref/heads/"+BRANCH)["object"]["sha"]
    if not re.fullmatch("[0-9a-f]{40}",head):
        raise ValueError("Bad Beta revision")
    runs = c.pages("actions/runs?branch=beta%2Fwindows","workflow_runs")
    if any(r["status"]!="completed" for r in runs):
        return "busy",head
    feed = c.api("contents/rosavio-beta-win64.xml?ref="+FEED)
    item, = ET.fromstring(base64.b64decode(feed["content"])).findall("update")
    v, build = item.attrib["appVersion"], item.attrib["buildID"]
    tag = PREFIX+build
    if not re.fullmatch("[0-9]{14}",build) or item.find("patch").attrib["URL"] != f"https://github.com/{REPO}/releases/download/{tag}/rosavio-beta-win64.mar":
        raise ValueError("Invalid Beta channel")
    if version(v)>=wanted:
        return "current",head
    if c.api(f"contents/versions/{target}.json?ref="+STATE,missing=True) is not None:
        return "reserved",head
    refs = {r["ref"].split("/")[-1] for r in c.pages("git/matching-refs/tags/"+PREFIX)}
    releases = [r for r in c.pages("releases") if r["tag_name"].startswith(PREFIX)]
    # Retention keeps the Git tags of retired, older Beta packages.
    present = {r["tag_name"] for r in releases}
    if tag not in present or not present.issubset(refs) or any(
            not re.fullmatch(PREFIX + r"[0-9]{14}", t) or t >= tag for t in refs - present):
        raise ValueError("Beta tags and releases disagree")
    for r in releases:
        m=re.fullmatch(r"Rosavio Beta ([0-9.]+) · Windows x64 · ([0-9]{14})",r["name"])
        if not m or PREFIX+m[2]!=r["tag_name"] or r["draft"] or not r["prerelease"]:
            raise ValueError("Unexpected Beta release")
        if m[2]>build or version(m[1])>=wanted:
            raise ValueError("Beta release ahead of feed")
        if m[2]==build and m[1]!=v:
            raise ValueError("Inconsistent Beta version")
    return "ready",head

def check(c, current=stable, apply=False):
    target=current()
    state,sha=inventory(c,target)
    if state!="ready" or not apply:
        return target,state
    if current()!=target or inventory(c,target)!=("ready",sha):
        return target,"changed"
    if c.api("git/ref/heads/"+STATE,missing=True) is None:
        c.api("git/refs","POST",{"ref":"refs/heads/"+STATE,"sha":os.environ["GITHUB_SHA"]})
    # Create-only reservation. Never retry even if the dispatch response is lost.
    inputs={"firefox":target,"source":sha}
    content=base64.b64encode(json.dumps(inputs).encode()).decode()
    c.api(f"contents/versions/{target}.json","PUT",{"branch":STATE,"content":content,"message":"Reserve Windows Beta "+target})
    c.api(f"actions/workflows/{FILE}/dispatches","POST",{"ref":BRANCH,"inputs":inputs})
    return target,"dispatched"

if __name__=="__main__":
    write="--apply" in sys.argv
    if write and (os.getenv("GITHUB_REPOSITORY")!=REPO or os.getenv("GITHUB_REF")!="refs/heads/main" or os.getenv("GITHUB_EVENT_NAME")!="workflow_run"):
        raise RuntimeError("Only from the main status clock")
    from beta_plus_handoff import handoff
    client = Client()
    from beta_ai_handoff import handoff as ai_handoff
    from beta_linux_handoff import handoff as linux_handoff
    print("Beta Linux handoff:",linux_handoff(client,stable,apply=write),flush=True)
    assistant = ai_handoff(client, stable, apply=write)
    print("Beta assistant handoff:", assistant, flush=True)
    if assistant in ("dispatched", "reserved"):
        sys.exit(0)
    from beta_video_handoff import handoff as video_handoff
    video = video_handoff(client,stable,apply=write)
    print("Video Finder transfer:",video,flush=True)
    if video in ("dispatched","reserved"):
        sys.exit(0)
    if video == "consumed":
        from beta_video_handoff import ui_handoff
        eta = ui_handoff(client, stable, apply=write)
        print("Beta interface:",eta,flush=True)
        if eta in ("dispatched","reserved"):
            sys.exit(0)
    from beta_video_handoff import radeon_handoff
    radeon = radeon_handoff(client,stable,apply=write)
    print("Radeon Linux:",radeon,flush=True)
    if radeon in ("dispatched","reserved"):
        sys.exit(0)
    from beta_video_handoff import blue8_handoff
    blue8 = blue8_handoff(client,stable,apply=write)
    print("Beta eight improvements:",blue8,flush=True)
    if blue8 in ("dispatched","reserved"):
        sys.exit(0)
    result = handoff(client,stable,apply=write)
    print("Beta Plus handoff:",result,flush=True)
    if result != "dispatched":
        from beta_amo_carry import carry
        print("AMO compatibility:",carry(client,apply=write),flush=True)
        print(check(client,apply=write))
