"""Read the published Stable tag, never run downloaded code."""
import os,json,re,urllib.request,urllib.error,time,base64,hashlib

def transient(error):
    if isinstance(error, urllib.error.HTTPError):
        return error.code in (500,502,503,504)
    return isinstance(getattr(error,"reason",error),(TimeoutError,ConnectionError))

def read_url(request,timeout):
    for delay in (3,10,25,None):
        try:
            return urllib.request.urlopen(request,timeout=timeout)
        except (urllib.error.URLError,TimeoutError,ConnectionError) as error:
            if isinstance(error,urllib.error.HTTPError):error.close()
            if delay is None or not transient(error):
                raise
            time.sleep(delay)

def stable_file(repo,sha,path,api):
    try:
        with read_url(f"https://raw.githubusercontent.com/{repo}/{sha}/{path}",timeout=30) as f:
            data=f.read(2000001)
    except (urllib.error.URLError,TimeoutError,ConnectionError) as error:
        if not transient(error):raise
        print("Raw host unavailable, checking pinned GitHub contents",path)
        item=api(f"contents/{path}?ref={sha}")
        if item["type"]!="file" or item["path"]!=path or item["encoding"]!="base64":
            raise ValueError("Unexpected Stable file")
        data=base64.b64decode(item["content"].replace("\n",""),validate=True)
        blob=hashlib.sha1(b"blob %d\0"%len(data)+data).hexdigest()
        if len(data)!=item["size"] or blob!=item["sha"]:raise ValueError("Incorrect Stable blob")
    if not data or len(data)>2000000:raise ValueError("Invalid Stable file size")
    return data.decode("utf8")

from pathlib import Path

def evidence(read):
    engine=read("scripts/rosavio-pages/RosavioActionEngine.sys.mjs")
    install=read("stable/control/install.py")
    lib=read("stable/control/beta-library.js")
    media=read("media/youtube-background.js")
    if "import { Control }" not in install or "beta-library.js" not in install:raise ValueError("Check Stable control installation")
    def number(src,pattern):
        n,=re.findall(pattern,src)
        return int(n)
    available={0:'rv-menu-tools' in lib,6:'rv-compare-tabs' in read("stable/control/assistant.js"),5:'getContentBlockingLog' in lib}
    return dict(exclusive=[i for i in available if not available[i]],actions=number(engine,r"SLOTS = Control \? (\d+)"),steps=number(engine,r"Control && !legacy \? (\d+)"),
        groups='titleGroups(' in lib and 'addTabGroup(' in lib, memory='function memory()' in lib,editor='function editor()' in lib,
        count=number(lib,r"items.length > (\d+)"),size=number(lib,r"x.urls.length <= (\d+)"),
        history='beta-history.js' in read("media/sidebar.html"),recent=number(media,r"recentNames\.filter\(.+?\.slice\(0,(\d+)\)")+1)
if __name__=="__main__":
    repo="aheinen1971-cmd/rosavio"
    def api(path):
        req=urllib.request.Request("https://api.github.com/repos/"+repo+"/"+path)
        req.add_unredirected_header("Authorization","Bearer "+os.environ["GH_TOKEN"])
        with read_url(req,timeout=25) as f:return json.load(f)
    release=api("releases/latest")
    tag=release["tag_name"]
    if release["draft"] or release["prerelease"] or not re.fullmatch(r"v[\d.]+-rosavio\.\d+",tag):raise ValueError("Unexpected Stable tag")
    ref=api("git/ref/tags/"+tag)["object"]
    sha=ref["sha"]
    if ref["type"]!="commit" or not re.fullmatch("[0-9a-f]{40}",sha):raise ValueError("Unexpected Stable revision")
    def read(path):
        return stable_file(repo,sha,path,api)
    result=evidence(read)
    result["tag"]=tag
    print(tag,sha,result)
    with open(os.environ["GITHUB_ENV"],"a",encoding="utf8") as f:f.write("RV_STABLE_FACTS="+json.dumps(result,separators=(",",":"))+"\n")
