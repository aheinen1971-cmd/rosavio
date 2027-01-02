"""SPDX-License-Identifier: MPL-2.0. Extend only the prepared Beta source tree."""
import json
from pathlib import Path

HERE = Path(__file__).parent


def install(browser, change):
    content = browser / "base/content"
    actors = browser / "actors"
    about = browser / "components/about"
    registry = browser / "components/DesktopActorRegistry.sys.mjs"

    module = "RosavioControl.sys.mjs"
    (actors / module).write_bytes((HERE / module).read_bytes())
    marker = 'FINAL_TARGET_FILES.actors += ["RosavioActionEngine.sys.mjs"]'
    change(actors / "moz.build", marker, marker + f'\nFINAL_TARGET_FILES.actors += ["{module}"]')
    change(actors / "RosavioActionEngine.sys.mjs", "export const Control = null;",
           'import { Control } from "resource:///actors/RosavioControl.sys.mjs";\nexport { Control };')

    for actor in ("BetaStatusChild.sys.mjs", "BetaStatusParent.sys.mjs", "RosavioPlusChild.sys.mjs", "RosavioPlusParent.sys.mjs"):
        (actors / actor).write_bytes((HERE / actor).read_bytes())
        change(actors / "moz.build", marker, marker + f'\nFINAL_TARGET_FILES.actors += ["{actor}"]')
    change(registry, 'let JSWINDOWACTORS = {', """let JSWINDOWACTORS = {
  BetaStatus: {
    parent: {esModuleURI: "resource:///actors/BetaStatusParent.sys.mjs"},
    child: {esModuleURI: "resource:///actors/BetaStatusChild.sys.mjs",
      events: {DOMContentLoaded: {capture:true}, BetaStatusRead: {wantUntrusted:true}, click: {capture:true}}},
    matches: ["about:rosavio-status"], allFrames:false, safeForUntrustedWebProcess:true,
  },
  RosavioPlus: {
    parent: {esModuleURI: "resource:///actors/RosavioPlusParent.sys.mjs"},
    child: {esModuleURI: "resource:///actors/RosavioPlusChild.sys.mjs",
      events: {input: {capture:true}, change: {capture:true}}},
    matches: ["https://*/*","http://*/*"], allFrames: false, safeForUntrustedWebProcess: true,
  },""")
    orbit = [line.split("|") for line in (HERE/"orbit.txt").read_text("utf8").splitlines()]
    if len(orbit)!=20 or any(len(r)!=8 or not all(r) for r in orbit) or {r[0] for r in orbit}!={r.split("|")[0] for r in (HERE/"site.txt").read_text("utf8").splitlines()}:
        raise ValueError("Incomplete Orbit translations")
    files = ("beta-plus.js", "beta-library.js", "rosavio-control.js", "rosavio-control.css", "rosavio-control-host.js", "rosavio-control-bar.css")
    status_files = sorted((HERE / "status").iterdir())
    if not any(f.name == "index.html" for f in status_files):
        raise ValueError("Missing Beta status center")
    for f in status_files:
        (content / ("rvhub-" + f.name)).write_bytes(f.read_bytes())
    for filename in files:
        (content / filename).write_bytes((HERE / filename).read_bytes())
    with (content/"rosavio-control-host.js").open("ab") as host:
        host.write(("\n;window.rvOrbitWords=(labels=>labels[Services.locale.appLocaleAsBCP47]||labels['en-US'])("+json.dumps({k:v for k,*v in orbit})+");\n").encode())
    with (content/"rosavio-control-host.js").open("ab") as host:
        host.write(b"\n"+(HERE/"ublock-toolbar.js").read_bytes())
    extras = {k:v for k,*v in (line.split("|") for line in (HERE/"extra.txt").read_text("utf8").splitlines())}
    if set(extras)!=set(json.loads((HERE.parents[1]/"scripts/requested-languages.json").read_bytes())["locales"]) or any(len(v)!=10 or not all(v) for v in extras.values()):
        raise ValueError("Invalid Beta tools translations")
    change(content/"beta-library.js","null /*EXTRA27*/",json.dumps(extras))
    care_rows = [line.split("|") for line in (HERE/"care.txt").read_text("utf8").splitlines()]
    if len(care_rows)!=20 or {r[0] for r in care_rows}!=set(extras) or any(len(r)!=4 or not all(r) for r in care_rows):
        raise ValueError("Missing recovery tool translations")
    change(content/"beta-library.js","null /*CARE27*/",json.dumps({k:v for k,*v in care_rows}))
    features = [line.split("|") for line in (HERE/"atelier.txt").read_text("utf8").splitlines()]
    if len(features)!=20 or {r[0] for r in features}!=set(extras) or any(len(r)!=25 or not all(r) for r in features):
        raise ValueError("Invalid Beta tool labels")
    tools = (HERE/"atelier.js").read_text("utf8").replace("null /*ATELIER*/",json.dumps({r[0]:r[1:] for r in features}))
    labels = [line.split("|") for line in (HERE/"five.txt").read_text("utf8").splitlines()]
    if len(labels)!=20 or {r[0] for r in labels}!=set(extras) or any(len(r)!=11 or not all(r) for r in labels):
        raise ValueError("Invalid Beta five translations")
    five = (HERE/"five.js").read_text("utf8").replace("null /*FIVE_LABELS*/",json.dumps({r[0]:r[1:] for r in labels}))
    change(content/"beta-library.js","/*ATELIER_CODE*/",five+"\n"+tools)
    ai_rows = [line.split("|") for line in (HERE/"assistant.txt").read_text(encoding="utf8").splitlines()]
    ai_words = {row[0]:row[1:] for row in ai_rows}
    if (len(ai_rows) != 20 or set(ai_words) != set(json.loads((HERE.parents[1]/"scripts/requested-languages.json").read_bytes())["locales"])
            or any(len(row) != 16 or not all(row) for row in ai_rows)):
        raise ValueError("Incomplete offline assistant labels")
    with (content/"rosavio-control-host.js").open("ab") as host:
        host.write(b"\n"+(HERE/"assistant.js").read_bytes().replace(b"null /*ASSISTANT_WORDS*/",json.dumps(ai_words).encode("ascii")))
    with (content/"rosavio-control-bar.css").open("ab") as style:
        style.write(b"\n"+(HERE/"assistant.css").read_bytes())
    def site_rows(name):
        return [r.split("|") for r in (HERE/name).read_text("utf8").splitlines()]
    words = site_rows("site.txt")
    if len(words)!=20 or {r[0] for r in words} != set(ai_words) or any(len(r)!=11 or not all(r) for r in words):
        raise ValueError("Invalid site tools translations")
    watch_rows = site_rows("watch.txt")
    watch = {r[0]:r[1:] for r in watch_rows}
    if len(watch_rows)!=20 or set(watch)!=set(ai_words) or any(len(r)!=5 or not all(r) for r in watch_rows):
        raise ValueError("Invalid tab watch translations")
    downloads = {r[0]:r[45] for r in site_rows("center.txt")}
    blocked = {r[0]:r[6] for r in site_rows("extra.txt")}
    data = {r[0]:r[1:]+[downloads[r[0]],blocked[r[0]]]+watch[r[0]] for r in words}
    with (content/"rosavio-control-host.js").open("ab") as host:
        host.write(b"\n"+(HERE/"site.js").read_bytes().replace(b"null /*SITE_WORDS*/",json.dumps(data).encode("ascii")))
    with (content/"rosavio-control-bar.css").open("ab") as style:
        style.write(b"\n"+(HERE/"site.css").read_bytes())
    rows=[line.split("|") for line in (HERE/"center.txt").read_text("utf8").splitlines()]
    center={r[0]:r[1:] for r in rows}
    if set(center)!=set(ai_words) or len(rows)!=20 or any(len(r)!=53 or not all(r) or r[42].count("%")!=1 for r in rows):
        raise ValueError("Incomplete control center translations")
    for js in ("rosavio-control.js","beta-library.js","rosavio-control-host.js"):
        change(content/js, "null /*CENTER*/", json.dumps(center,ensure_ascii=True))
    studio = [row.split("|") for row in (HERE/"appearance.txt").read_text(encoding="utf8").splitlines()]
    labels = {row[0]:row[1:] for row in studio}
    scenes = [r.split("|") for r in (HERE/"aurora.txt").read_text("utf8").splitlines()]
    if len(scenes)!=20 or {r[0] for r in scenes}!=set(labels) or any(len(r)!=7 or not all(r) for r in scenes):
        raise ValueError("Invalid Aurora labels")
    change(content/"beta-plus.js","null /*AURORA*/",json.dumps({r[0]:r[1:] for r in scenes}))
    blue = [r.split("|") for r in (HERE/"studio28.txt").read_text("utf8").splitlines()]
    if len(blue)!=20 or {r[0] for r in blue}!=set(labels) or any(len(r)!=10 or not all(r) for r in blue):
        raise ValueError("Missing Beta studio language")
    change(content/"beta-plus.js","null /*BLUE28*/",json.dumps({r[0]:r[1:] for r in blue}))
    if (len(studio)!=20 or set(labels)!=set(json.loads((HERE.parents[1]/"scripts/requested-languages.json").read_bytes())["locales"])
            or any(len(row)!=8 or not all(item.strip() for item in row) for row in studio)):
        raise ValueError("Incomplete design studio labels")
    change(content/"beta-plus.js", "null /*STUDIO_WORDS*/", json.dumps(labels,ensure_ascii=False))
    rows = [line.split("|") for line in (HERE/"plus.txt").read_text(encoding="utf8").splitlines()]
    words = {r[0]:r[1:] for r in rows}
    if len(rows)!=20 or set(words)!=set(json.loads((HERE.parents[1]/"scripts/requested-languages.json").read_bytes())["locales"]) or any(len(r)!=27 or not all(r) for r in rows):
        raise ValueError("Incomplete Beta tools translations")
    change(content/"beta-plus.js", "null /*PLUS_WORDS*/", json.dumps(words,ensure_ascii=False))
    change(browser / "base/jar.mn", "browser.jar:", "browser.jar:\n" +
           "\n".join(f"        content/browser/{name} (content/{name})" for name in (*files, *("rvhub-" + f.name for f in status_files))))

    change(about / "components.conf", "    'rosavio-actions',", "    'rosavio-actions',\n    'rosavio-control',\n    'rosavio-status',")
    anchor = '    {"rosavio-actions",'
    change(about / "AboutRedirector.cpp", anchor,
           '''    {"rosavio-status", "chrome://browser/content/rvhub-index.html",
     nsIAboutModule::URI_SAFE_FOR_UNTRUSTED_CONTENT |
     nsIAboutModule::URI_MUST_LOAD_IN_CHILD | nsIAboutModule::ALLOW_SCRIPT},
    {"rosavio-control", "chrome://browser/content/rosavio-actions.html",
     nsIAboutModule::URI_SAFE_FOR_UNTRUSTED_CONTENT |
     nsIAboutModule::URI_MUST_LOAD_IN_CHILD | nsIAboutModule::ALLOW_SCRIPT},
''' + anchor)
    change(registry, 'matches: ["about:rosavio-actions"]',
           'matches: ["about:rosavio-actions", "about:rosavio-control"]')
    marker = 'RosavioActionsRead: {wantUntrusted: true, capture: true},'
    change(registry, marker, marker + '\n      RosavioActionsPreview: {wantUntrusted: true, capture: true},')

    def extend(path, template):
        first = template.format(i=8)
        change(content / path, first, "\n".join(template.format(i=n) for n in range(8, 33)))

    extend("browser-sets.inc.xhtml", '    <command id="cmd_rosavioAction{i}" disabled="true"/>')
    extend("browser-sets.inc.xhtml", '    <key id="key_rosavioAction{i}" command="cmd_rosavioAction{i}"/>')
    extend("browser-menubar.inc.xhtml", '          <menuitem id="menu_rosavioAction{i}" label="Rosavio {i}" '
           'key="key_rosavioAction{i}" command="cmd_rosavioAction{i}"/>')
    marker = '<script src="chrome://browser/content/rosavio-actions-menu.js"></script>'
    change(content / "browser.xhtml", marker,
           '<script src="chrome://browser/content/beta-plus.js"></script>\n'
           '<script src="chrome://browser/content/beta-library.js"></script>\n'
           '<script src="chrome://browser/content/rosavio-control-host.js"></script>\n' + marker)
    marker = '<link rel="stylesheet" href="chrome://browser/skin/" />'
    change(content / "browser.xhtml", marker, marker +
           '\n  <link rel="stylesheet" href="chrome://browser/content/rosavio-control-bar.css" />')
    html = content / "rosavio-actions.html"
    marker = '<script defer src="chrome://browser/content/rosavio-actions.js"></script>'
    change(html, marker, '''<link rel="stylesheet" href="chrome://browser/content/rosavio-control.css">
  <script defer src="chrome://browser/content/rosavio-control.js"></script>
  ''' + marker)
    for name, anchor in (("options", '  <div class="layout">'), ("placement", '          <div class="row actions">')):
        change(html, anchor, (HERE / (name + ".html")).read_text(encoding="utf-8") + anchor)
