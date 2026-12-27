"""Read the published Stable tag, never run downloaded code."""
import os,json,re,urllib.request,urllib.error,time

def read_url(request,timeout):
    for delay in (3,10,25,None):
        try:
            return urllib.request.urlopen(request,timeout=timeout)
        except urllib.error.HTTPError as error:
            error.close()
            if delay is None or error.code not in (500,502,503,504):
                raise
            time.sleep(delay)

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
        with read_url(f"https://raw.githubusercontent.com/{repo}/{sha}/{path}",timeout=30) as f:return f.read(2000000).decode("utf8")
    result=evidence(read)
    result["tag"]=tag
    print(tag,sha,result)
    with open(os.environ["GITHUB_ENV"],"a",encoding="utf8") as f:f.write("RV_STABLE_FACTS="+json.dumps(result,separators=(",",":"))+"\n")
