"""Only superseded Windows Beta prereleases and resolved, empty failed runs."""
import hashlib, base64, datetime as dt, json, os, re, subprocess
from pathlib import Path
from xml.etree import ElementTree as ET
from beta_watch import Client, BRANCH, PREFIX, FEED, REPO, FILE
from actions_history import protected

XML = "rosavio-beta-win64.xml"
MAR = "rosavio-beta-win64.mar"
NAMES = {XML, MAR, "Rosavio-Beta-Setup.exe", "SHA256SUMS.txt", "upstream.json"}
BASE = f"https://github.com/{REPO}/releases/download/"
PATH = ".github/workflows/" + FILE
TAG = re.compile(PREFIX+r"[0-9]{14}")
CHECKS = {"Test setup, browser, profile location, shortcuts and uninstall",
          "Sign only a validated Rosavio Beta MAR",
          "Verify the native signature and test upgrade from the previous Beta"}
PUBLISH = "Publish only a Beta prerelease and advance the separate Beta feed"

def require(ok):
    if not ok:
        raise ValueError("Beta evidence incomplete or changed; no further deletion")

def channel(c, ref):
    doc = c.api(f"contents/{XML}?ref={ref}")
    update, = ET.fromstring(base64.b64decode(doc["content"])).findall("update")
    patch, = update.findall("patch")
    tag = PREFIX + update.attrib["buildID"]
    require(TAG.fullmatch(tag) and patch.get("URL")==BASE+tag+"/"+MAR and
            patch.get("type")=="complete" and patch.get("hashFunction")=="sha512" and
            re.fullmatch("[a-f0-9]{128}",patch.get("hashValue","")))
    return tag, update.get("displayVersion",update.attrib["appVersion"]), int(patch.attrib["size"])

def verify(c, rel, runs):
    tag=rel["tag_name"]
    title=re.fullmatch(r"Rosavio Beta ([0-9]+\.[0-9]+(?:\.[0-9]+|b[1-9][0-9]*)?) · Windows x64 · ([0-9]{14})",rel["name"])
    require(title and PREFIX+title[2]==tag and rel["prerelease"] is True and rel["draft"] is False
            and rel["published_at"] and re.fullmatch("[0-9a-f]{40}",rel["target_commitish"]))
    assets=rel["assets"]
    require(len(assets)==len(NAMES) and {a["name"] for a in assets}==NAMES)
    for a in assets:
        require(a["state"]=="uploaded" and a["size"]>0 and re.fullmatch("sha256:[0-9a-f]{64}",a["digest"])
                and a["browser_download_url"]==BASE+tag+"/"+a["name"])
    match=[r for r in runs if r["conclusion"]=="success" and r["head_sha"]==rel["target_commitish"]
           and r["run_started_at"]<=rel["published_at"]<=r["updated_at"]]
    require(len(match)==1)
    run=match[0]
    jobs=c.pages(f"actions/runs/{run['id']}/jobs","jobs")
    require({j["name"] for j in jobs} in ({"windows","prerelease"},{"admission","windows","prerelease"}))
    for j in jobs:
        require(j["conclusion"]=="success" and j["head_sha"]==run["head_sha"] and j["run_attempt"]==run["run_attempt"])
        ok={s["name"] for s in j["steps"] if s["conclusion"]=="success"}
        if j["name"]=="windows":require(CHECKS<=ok)
        if j["name"]=="prerelease":require(PUBLISH in ok)
    return (tag,title[1],next(a["size"] for a in assets if a["name"]==MAR))

def fingerprint(rel):
    return hashlib.sha256(json.dumps([rel[k] for k in ("tag_name","name","target_commitish","updated_at","body","prerelease","draft")] +
        [sorted((a["name"],a["digest"],a["size"],a["state"]) for a in rel["assets"])],sort_keys=True).encode()).hexdigest()

def plan(c, now):
    all_runs=c.pages("actions/runs?branch=beta%2Fwindows","workflow_runs")
    if any(r["status"]!="completed" for r in all_runs):
        return {"skip":"active Beta"}
    runs=[r for r in all_runs if r["path"]==PATH and r["head_branch"]==BRANCH and
          r["event"] in ("push","workflow_dispatch") and r["head_repository"] and r["head_repository"]["full_name"]==REPO]
    releases=c.pages("releases")
    ordered=sorted((r for r in releases if TAG.fullmatch(r["tag_name"])),key=lambda r:r["tag_name"],reverse=True)
    if len(ordered)<2:return {"skip":"fewer than two Beta releases"}
    head=c.api("git/ref/heads/"+FEED)["object"]["sha"]
    parent,=c.api("git/commits/"+head)["parents"]
    current,rollback=[channel(c,ref) for ref in (head,parent["sha"])]
    require(current[0]>rollback[0])
    require([verify(c,r,runs) for r in ordered[:2]]==[current,rollback])
    keep=protected(releases)
    tracked=subprocess.run(["git","grep","-h","-E",PREFIX+"[0-9]{14}","--","."],capture_output=True)
    require(tracked.returncode in (0,1))
    refs=tracked.stdout.decode(errors="ignore")+json.dumps(releases)
    targets=[]
    for r in ordered[2:]:
        tag=r["tag_name"]
        if refs.count(tag)>json.dumps(r).count(tag) or tag in r.get("body","") or r.get("immutable"):continue
        if dt.datetime.fromisoformat(r["published_at"].replace("Z","+00:00"))>now-dt.timedelta(days=7):continue
        verify(c,r,runs)
        targets.append(r["id"])
    failed=[]
    for r in runs:
        if (r["conclusion"] not in ("failure","timed_out","cancelled","skipped") or r["run_attempt"]!=1
            or str(r["id"]) in keep or r["updated_at"]>=ordered[0]["published_at"]
            or any(t["target_commitish"]==r["head_sha"] for t in ordered)
            or dt.datetime.fromisoformat(r["updated_at"].replace("Z","+00:00"))>now-dt.timedelta(days=30)):continue
        if c.api(f"actions/runs/{r['id']}/artifacts?per_page=1")["total_count"]==0:failed.append(r["id"])
    return {"feed":head,"keep":[current[0],rollback[0]],"fingerprints":{str(t["id"]):fingerprint(t) for t in ordered if t["id"] in targets[-3:]},"releases":targets[-3:],"runs":failed[-10:]}

def execute(c,now,live,save):
    result={"dryRun":not live,"plan":plan(c,now),"deleted":[]}
    save(result)
    initial=result["plan"]
    for key,prefix in [("runs","actions/runs/"),("releases","releases/")]:
        for ident in initial.get(key,[]):
            require(type(ident) is int and ident>0)
            fresh=plan(c,now)
            require(fresh.get("feed")==initial["feed"] and fresh["keep"]==initial["keep"] and ident in fresh[key])
            if not live:continue
            path=prefix+str(ident)
            item=c.api(path)
            require(item["id"]==ident)
            if key=="runs":
                require(item["path"]==PATH and item["head_branch"]==BRANCH and item["status"]=="completed"
                        and item["conclusion"] in ("failure","timed_out","cancelled","skipped")
                        and item["run_attempt"]==1 and not c.api(path+"/artifacts?per_page=1")["total_count"])
            else:
                require(fingerprint(item)==initial["fingerprints"][str(ident)] and TAG.fullmatch(item["tag_name"]) and item["tag_name"]<initial["keep"][1]
                        and item["prerelease"] and not item["draft"] and not item.get("immutable"))
            require(c.api("git/ref/heads/"+FEED)["object"]["sha"]==initial["feed"])
            c.api(path,"DELETE")
            result["deleted"].append(path)
            save(result)
    return result

if __name__=="__main__":
    live=(os.getenv("GITHUB_EVENT_NAME")=="schedule" and os.getenv("GITHUB_REPOSITORY")==REPO
          and os.getenv("GITHUB_REF")=="refs/heads/main" and os.getenv("GITHUB_RUN_ATTEMPT")=="1"
          and os.getenv("GITHUB_ACTIONS")=="true" and os.getenv("GITHUB_WORKFLOW_REF")==REPO+"/.github/workflows/rosavio-cleanup.yml@refs/heads/main")
    print(execute(Client(),dt.datetime.now(dt.timezone.utc),live,
          lambda r:Path("beta-retention.json").write_text(json.dumps(r,indent=2))))
