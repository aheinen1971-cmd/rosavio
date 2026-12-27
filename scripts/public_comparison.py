"""Refresh the comparison from published update channels, never from branch tips."""
import hashlib
import json
import re
from pathlib import Path
from xml.etree import ElementTree
from maintenance_http import read_url, run_gh

REPO = "aheinen1971-cmd/rosavio"
BASE = f"https://github.com/{REPO}/releases/"
RAW = f"https://raw.githubusercontent.com/{REPO}/"
FEEDS = [
    BASE+"latest/download/rosavio-win64-update.xml",
    BASE+"download/rosavio-linux-x64-latest/rosavio-linux-x64-update.xml",
    RAW+"rosavio-beta-feed/rosavio-beta-win64.xml",
    RAW+"rosavio-linux-beta-feed/rosavio-beta-linux-x64.xml",
]


def api(route):
    return json.loads(run_gh(["gh","api","repos/"+REPO+"/"+route]).stdout)


def published(index):
    update, = ElementTree.fromstring(read_url(FEEDS[index]))
    patch, = [p for p in update if p.get("type") == "complete"]
    url = patch.attrib["URL"]
    tag = url.split("/")[-2]
    if not url.startswith(BASE+"download/") or not re.fullmatch(r"[a-z0-9.-]+", tag):
        raise ValueError("Unexpected update address")
    release = api("releases/tags/"+tag)
    if release["draft"] or release["prerelease"] != (index >= 2):
        raise ValueError("Unexpected release channel")
    asset, = [a for a in release["assets"] if a["browser_download_url"] == url]
    if asset["size"] != int(patch.attrib["size"]) or not asset["name"].endswith(".mar"):
        raise ValueError("Update file mismatch")
    ref = api("git/ref/tags/"+tag)["object"]
    if ref["type"] != "commit" or not re.fullmatch("[a-f0-9]{40}",ref["sha"]):
        raise ValueError("Missing release source")
    return ref["sha"]


def facts(read, channel):
    pages = "scripts/rosavio-pages/"
    control = channel+"/control/"
    engine = read(pages+"RosavioActionEngine.sys.mjs")
    lib = read(control+"beta-library.js")
    media = read("media/youtube-background.js")
    workspace = read(pages+"RosavioWorkspaceParent.sys.mjs")
    assistant = read(control+"assistant.js")
    desk = json.JSONDecoder().raw_decode(lib.split("const translations = (",1)[1])[0]
    labels = {}
    for line in read(control+"plus.txt").splitlines():
        language,*names = line.split("|")
        key = {"en-US":"en","es-ES":"es"}.get(language, language)
        labels[key] = [names[i] for i in (0,4,9,12,17)] + ["uBlock Origin"] + desk[key.split("-")[0]].split("|")[:5]
    for source, markers in [
        (read(control+"install.py"), ["import { Control }", "beta-library.js"]),
        (lib, ["titleGroups(", "addTabGroup(", "function editor()", "about:processes"]),
        (read(pages+"rosavio-workspace.js"), ["trail-history","preview.append(button)"]),
        (read(pages+"rosavio-tools-menu.js"), ["duplicateTabs()", "inaktiv"]),
        (read(channel+"/ublock.py"), ["def bundle("]),
        (read("media/sidebar.html"), ["beta-history.js"]),
        (read("media/beta-history.js"), ["controller.recentNames()", "function filter()"]),
        (read("media/queue.js"), ["alreadySaved"]),
    ]:
        for marker in markers:
            if marker not in source:
                raise ValueError("Recheck comparison: "+marker)
    def number(source, pattern):
        value, = re.findall(pattern, source)
        return int(value)
    return dict(a=number(engine,r"SLOTS = Control \? (\d+)"),
                s=number(engine,r"Control && !legacy \? (\d+)"),
                n=number(lib,r"items.length > (\d+)"),
                t=number(lib,r"x.urls.length <= (\d+)"),
                h=number(workspace,r"current.trail\)\)\]\.slice\(0,(\d+)\)"),
                v=number(media,r"recentNames\.filter\(.+?\.slice\(0,(\d+)\)")+1,
                labels=labels,extra=["rv-menu-tools" in lib,"rv-compare-tabs" in assistant,
                       "getContentBlockingLog" in lib])


def render(source, facts_by_platform):
    words = json.loads(Path(__file__).with_name("comparison-locales.json").read_text("utf8"))
    start = source.index("hubCompare=")+len("hubCompare=")
    table, length = json.JSONDecoder().raw_decode(source[start:])
    if len(table)!=20 or set(table)!=set(words):
        raise ValueError("Missing translation")
    for locale, entry in table.items():
        w = words[locale]
        entry[0] = "Rosavio Stable ↔ Rosavio Beta"
        rows = entry[2]
        if len(rows)!=6:
            raise ValueError("Review new comparison rows")
        for col, pair in enumerate(facts_by_platform,1):
            for row, key in zip(rows,["actions","collections","tabs","performance","menu","video"]):
                fmt = w[key] if key!="collections" else w["backup"]+" · "+w[key]
                win,linux = [fmt.format(**values) for values in pair]
                row[col] = win if win==linux else f"Windows · {win} / Linux · {linux}"
        labels = [p["labels"][locale] for pair in facts_by_platform for p in pair]
        if any(len(group)!=11 or not all(group) for group in labels):
            raise ValueError("Incomplete shared tools")
        shared = [w["shared"]]+[group[0] for group in zip(*labels) if len(set(group))==1]
        only = []
        for i,label in enumerate(w["extras"]):
            if i == 0:
                label = rows[4][0]+" · "+label
            states = [p["extra"][i] for pair in facts_by_platform for p in pair]
            if all(states):
                shared.append(label)
            elif states==[False,False,True,True]:
                only.append(label)
        entry[3] = shared
        entry[4:] = [[w["only"]]+only]
    return source[:start]+json.dumps(table,ensure_ascii=False)+source[start+length:]


def main():
    folder = Path("docs/beta")
    data = folder/"hub-data.js"
    page = folder/"index.html"
    old = data.read_text("utf8")
    cache = {}
    values = []
    for i in range(4):
        sha = published(i)
        channel = "stable" if i<2 else "beta"
        if (channel,sha) not in cache:
            cache[channel,sha] = facts(lambda path: read_url(RAW+sha+"/"+path).decode(),channel)
        print(i,sha,"verified")
        values.append(cache[channel,sha])
    new = render(old,[values[:2],values[2:]])
    version = hashlib.sha256(new.encode()).hexdigest()[:12]
    markup = page.read_text("utf8")
    updated,count = re.subn(r"hub-data\.js\?v=[\w-]+","hub-data.js?v="+version,markup)
    if count!=1:
        raise ValueError("Missing comparison script")
    if new!=old or markup!=updated:
        data.write_text(new,encoding="utf8")
        page.write_text(updated,encoding="utf8")


if __name__=="__main__":
    main()
