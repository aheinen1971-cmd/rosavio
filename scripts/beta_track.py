"""MPL-2.0. Only released Firefox Betas, with the original numeric Gecko version."""
import base64, json, os, re, sys, urllib.request, urllib.error
from xml.etree import ElementTree as ET

REPO = "aheinen1971-cmd/rosavio"
CHANNELS = {"windows": ("beta/windows","win64","rosavio-beta-feed"),
            "linux": ("beta/linux-x64","linux-x64","rosavio-linux-beta-feed")}

def require(ok, message):
    if not ok:
        raise ValueError(message)

def identity(display):
    m=re.fullmatch(r"([0-9]+\.[0-9]+)b([1-9][0-9]*)", display)
    require(m, "Expected a released Firefox Beta")
    return m[1],int(m[2])

def newer(target,app,display):
    numeric,number=identity(target)
    wanted=tuple(map(int,numeric.split(".")))
    require(re.fullmatch(r"[0-9]+\.[0-9]+(?:\.[0-9]+)?",app),"Invalid app version")
    old=tuple(map(int,app.split(".")))
    if display==app:
        return wanted>old[:2]
    base,n=identity(display)
    require(base==app,"Mismatched display version")
    return (wanted,number)>(old,n)

def target():
    with urllib.request.urlopen("https://product-details.mozilla.org/1.0/firefox_versions.json",timeout=30) as f:
        v=json.load(f)["LATEST_FIREFOX_RELEASED_DEVEL_VERSION"]
    identity(v)
    with urllib.request.urlopen("https://archive.mozilla.org/pub/firefox/releases/"+v+"/SHA512SUMS",timeout=45) as f:
        sums=f.read().decode()
    require(re.search(r"(?m)^[0-9a-f]{128}\s+\*?source/firefox-"+re.escape(v)+r"\.source\.tar\.xz$",sums),"Missing released Beta source")
    return v

def api(path,body=None,missing=False,method=None):
    req=urllib.request.Request("https://api.github.com/repos/"+REPO+"/"+path,
        headers={"Authorization":"Bearer "+os.environ["GH_TOKEN"],"Content-Type":"application/json"},
        data=json.dumps(body).encode() if body is not None else None,method=method)
    try:
        with urllib.request.urlopen(req,timeout=45) as r:
            return json.load(r) if r.status!=204 else None
    except urllib.error.HTTPError as e:
        if e.code==404 and missing:return None
        raise

def state(p,v,kind):
    return "contents/firefox-beta/"+p+"/"+kind+"/"+v+".json"

def put(p,v,kind,info):
    api(state(p,v,kind),dict(branch="rosavio-beta-watch-state",message=kind+" "+p+" "+v,
        content=base64.b64encode(json.dumps(info).encode()).decode()),method="PUT")

def read(p,v,kind):
    item=api(state(p,v,kind)+"?ref=rosavio-beta-watch-state",missing=True)
    return json.loads(base64.b64decode(item["content"])) if item else None

STUDIO_BASE = {"windows":"a634a24f58079dbbba68e4ae55a1bf83acd06b4f",
               "linux":"641bcdc345b146296df7620b0bbe7b7ac5a47e70"}

def studio_version(v,app,display):
    return v==display=="163.0b7" and app=="163.0"

def candidate(p,v,studio=False):
    branch,key,feed=CHANNELS[p]
    sha=api("git/ref/heads/"+branch)["object"]["sha"]
    require(re.fullmatch("[0-9a-f]{40}",sha),"Branch revision")
    stem="rosavio-beta-"+key
    blob=api("contents/"+stem+".xml?ref="+feed)
    update,=ET.fromstring(base64.b64decode(blob["content"])).findall("update")
    patch,=update.findall("patch")
    b=update.attrib["buildID"]
    tag=stem+"-"+b
    require(re.fullmatch("[0-9]{14}",b) and patch.get("URL")==f"https://github.com/{REPO}/releases/download/{tag}/{stem}.mar"
            and patch.get("hashFunction")=="sha512" and re.fullmatch("[a-f0-9]{128}",patch.get("hashValue","")),"Beta MAR")
    if studio:
        require(studio_version(v,update.attrib["appVersion"],update.attrib["displayVersion"]),"Wrong Aurora baseline")
    elif not newer(v,update.attrib["appVersion"],update.attrib["displayVersion"]):return None
    rel=api("releases/tags/"+tag)
    require(rel["prerelease"] and not rel["draft"] and rel["tag_name"]==tag,"Unexpected baseline")
    if studio:require(rel["target_commitish"]==STUDIO_BASE[p],"Wrong source for Aurora")
    asset,=[a for a in rel["assets"] if a["name"]==stem+".mar"]
    require(asset["state"]=="uploaded" and asset["browser_download_url"]==patch.get("URL")
            and str(asset["size"])==patch.get("size"),"Missing baseline")
    return dict(source=sha,firefox=v,previous=b)

def watch(p,v,apply):
    branch,_,_=CHANNELS[p]
    data=candidate(p,v)
    if not data:return "current"
    if read(p,v,"reserved") or read(p,v,"started"):return "already reserved"
    route="actions/workflows/rosavio-"+p+"-beta.yml"
    for status in ("queued","in_progress","waiting","pending","requested"):
        if api(route+"/runs?branch="+branch.replace("/","%2F")+"&status="+status)["total_count"]:return "busy"
    if not apply:return data
    put(p,v,"reserved",data)
    inputs={"source":data["source"]}
    if p=="windows":inputs["firefox"]=v
    api(route+"/dispatches",dict(ref=branch,inputs=inputs))
    return "dispatched"

def admit(p):
    v=target()
    sha=os.environ["GITHUB_SHA"]
    require(os.environ["GITHUB_REF"]=="refs/heads/"+CHANNELS[p][0] and os.environ["GITHUB_EVENT_NAME"]=="workflow_dispatch"
            and os.environ["GITHUB_RUN_ATTEMPT"]=="1" and os.environ["BETA_SOURCE"]==sha,"Wrong run")
    if p=="windows":require(os.environ["BETA_VERSION"]==v,"Wrong version")
    data=candidate(p,v)
    require(data and data["source"]==sha and data==read(p,v,"reserved"),"Stale reservation")
    put(p,v,"started",dict(**data,run=os.environ["GITHUB_RUN_ID"]))
    with open(os.environ["GITHUB_OUTPUT"],"a") as out:print("version="+v,file=out)

STUDIO_HEAD = {'windows': 'd8794cf91e57c25f823a2eb48db1c28549b80c95', 'linux': 'c4593cf027d0ee909673468908e1fc694718ca8e'}
BRANCH_BASE = dict(STUDIO_BASE,linux='07616a6e298dae837ab96dfe7a37ad44c3b37444')
def handover(p,v):
    if v!="163.0b7" or read(p,v,"reserved-aurora28") or read(p,v,"started-aurora28"):
        return "inactive"
    branch=CHANNELS[p][0]
    prior=api("actions/runs/"+{"windows":"52296943627","linux":"52279825534"}[p])
    require(prior["head_branch"]==branch and prior["head_sha"]==STUDIO_BASE[p],"Unexpected predecessor")
    if prior["status"]!="completed" or prior["conclusion"]!="success":return "waiting for verified predecessor"
    route="actions/workflows/rosavio-"+p+"-beta.yml"
    for status in ("queued","in_progress","waiting","pending","requested"):
        if api(route+"/runs?branch="+branch.replace("/","%2F")+"&status="+status)["total_count"]:return "busy"
    head=STUDIO_HEAD[p]
    if api("git/ref/heads/"+branch)["object"]["sha"] not in (BRANCH_BASE[p],head):return "superseded"
    data=candidate(p,v,studio=True)
    if data["source"]==BRANCH_BASE[p]:
        require(api("git/ref/heads/prepared/aurora28-"+p)["object"]["sha"]==head,"Unexpected preparation")
        api("git/refs/heads/"+branch,dict(sha=head,force=False),method="PATCH")
    fresh=candidate(p,v,studio=True)
    require(fresh==dict(data,source=head) and target()==v,"Changed baseline")
    put(p,v,"reserved-aurora28",fresh)
    inputs=dict(source=head)
    if p=="windows":inputs["firefox"]=v
    api(route+"/dispatches",dict(ref=branch,inputs=inputs))
    return "dispatched"

if __name__=="__main__":
    require(os.environ["GITHUB_REPOSITORY"]==REPO,"Unexpected repository")
    if sys.argv[1]=="watch":
        require(os.environ["GITHUB_REF"]=="refs/heads/main","Only main can reserve")
        v=target()
        if "--apply" in sys.argv and not api("git/ref/heads/rosavio-beta-watch-state",missing=True):
            api("git/refs",dict(ref="refs/heads/rosavio-beta-watch-state",sha=os.environ["GITHUB_SHA"]))
        if "--apply" in sys.argv and v=="163.0b7":
            for p in CHANNELS:print(p,"Aurora",handover(p,v),flush=True)
        for p in CHANNELS:print(p,v,watch(p,v,"--apply" in sys.argv),flush=True)
    else:admit(sys.argv[1])
