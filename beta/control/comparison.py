"""MPL-2.0. Generate the offline comparison from this release's source."""
import json
import re
import os
from pathlib import Path

HERE = Path(__file__).parent
ROOT = HERE.parents[1]


def read(file):
    return file.read_text(encoding="utf-8")


def numbers(text, pattern):
    hits = re.findall(pattern, text)
    if len(hits) != 1:
        raise ValueError("Check Beta comparison limits: " + pattern)
    return [int(n) for n in (hits[0] if isinstance(hits[0], tuple) else [hits[0]])]


def data(root=ROOT):
    pages = root / "scripts/rosavio-pages"
    controls = root / "beta/control"
    engine = read(pages / "RosavioActionEngine.sys.mjs")
    library = read(controls / "beta-library.js")
    beta, stable = numbers(engine, r"SLOTS = Control \? (\d+) : (\d+);")
    steps, basic = numbers(engine, r"Control && !legacy \? (\d+) : (\d+)\)")
    count, = numbers(library, r"items.length > (\d+)")
    size, = numbers(library, r"x.urls.length <= (\d+)")
    history, = numbers(read(pages / "RosavioWorkspaceParent.sys.mjs"), r"current.trail\)\)\]\.slice\(0,(\d+)\)")
    recent, = numbers(read(root / "media/youtube-background.js"), r"recentNames\.filter\(.+?\.slice\(0,(\d+)\)")
    for file, markers in {
        controls / "beta-library.js": ["titleGroups(", "addTabGroup(", 'open("about:processes")', "function editor()", "setCustomWindowValue("],
        pages / "rosavio-workspace.js": ["preview.append(button)", "trail-history"],
        pages / "rosavio-tools-menu.js": ["duplicateTabs()", "inaktiv"],
        root / "media/sidebar.html": ['src="beta-history.js"'],
        root / "media/beta-history.js": ["controller.recentNames()", "function filter()"],
        root / "media/queue.js": ["alreadySaved"]
    }.items():
        source = read(file)
        for marker in markers:
            if marker not in source:
                raise ValueError(f"Review comparison: {file.name} lacks {marker}")
    locales = json.loads(read(root / "scripts/requested-languages.json"))["locales"]
    plus = {line.split("|")[0]:line.split("|")[1:] for line in read(controls / "plus.txt").splitlines()}
    desk = json.JSONDecoder().raw_decode(library.split("const translations = (",1)[1])[0]
    if set(desk) != {lang.split("-")[0] for lang in locales} or any(len(row.split("|")) != 18 for row in desk.values()):
        raise ValueError("Missing desk translations")
    facts=json.loads(os.environ.get("RV_STABLE_FACTS") or read(controls / "stable_facts.json"))
    extras={k:v for k,*v in (line.split("|") for line in read(controls/"extra.txt").splitlines())}
    result = {}
    for line in read(controls / "comparison.txt").splitlines():
        p = line.split("|")
        if len(p) != 19 or any(not v.strip() for v in p) or p[0] in result:
            raise ValueError("Invalid comparison row")
        if [re.findall(r"\{(\w+)\}", p[i]) for i in (5,17)] != [["h"],["v"]] or \
           sorted(re.findall(r"\{(\w+)\}",p[3])) != ["a","s"] or sorted(re.findall(r"\{(\w+)\}",p[6])) != ["n","t"]:
            raise ValueError("Invalid comparison placeholders")
        result[p[0]] = [p[1], p[18], [
            [p[2],p[3].format(a=stable,s=basic),p[3].format(a=beta,s=steps)],
            [p[4],p[5].format(h=history),p[6].format(n=count,t=size)],
            p[7:10],p[10:13],p[13:16],["Video Finder",p[16],p[17].format(v=recent+1)]
        ],[plus[p[0]][i] for i in (20,0,4,9,12,17)] + ["uBlock Origin"] + desk[p[0].split("-")[0]].split("|")[:5]]
        locale=p[0]
        heading,hint,rows,more=result[locale]
        rows[0][1]=p[3].format(a=facts["actions"],s=facts["steps"])
        rows[1][1]=p[6].format(n=facts["count"],t=facts["size"])
        if facts["groups"]:rows[2][1]=rows[2][2]
        if facts["memory"]:rows[3][1]+=" · "+rows[3][2]
        if facts["editor"]:rows[4][1]=rows[4][2]
        if facts["history"]:rows[5][1]=p[17].format(v=facts["recent"])
        result[locale][0]="Rosavio Stable ↔ Rosavio Beta"
        result[locale][3][0]=extras[locale][8]
    if len(result) != 20 or set(result) != set(locales):
        raise ValueError("Missing comparison locale")
    return result


def install(content):
    target = content / "rosavio-details.js"
    marker = "    content.append(headline);"
    source = read(target)
    if source.count(marker) != 1 or "beta-comparison" in source:
        raise ValueError("Unexpected update page layout")
    js = read(HERE / "comparison.js").replace("null /*DATA*/", json.dumps(data(),ensure_ascii=False))
    facts=json.loads(os.environ.get("RV_STABLE_FACTS") or read(HERE/"stable_facts.json"))
    changes=json.loads(read(HERE / "changes.json"))
    if set(changes)!=set(data()) or len(changes)!=20 or any(
        not isinstance(pair,list) or len(pair)!=2 or not all(isinstance(t,str) and 0<len(t.strip())<=1800 for t in pair)
        for pair in changes.values()):
        raise ValueError("Expected Beta change explanations in all 20 languages")
    js=js.replace("null /*CHANGES*/",json.dumps(changes,ensure_ascii=True))
    js=js.replace("null /*EXCLUSIVE*/",json.dumps(facts["exclusive"]))
    js=js.replace("null /*EXTRA27*/",json.dumps({k:v for k,*v in (line.split("|") for line in read(HERE/"extra.txt").splitlines())}))
    target.write_text(source.replace(marker,marker+"\n"+js),encoding="utf-8")
    with (content / "rosavio-details.css").open("a",encoding="utf-8") as css:
        css.write("\n"+read(HERE / "comparison.css"))
