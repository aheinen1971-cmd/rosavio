"""SPDX-License-Identifier: MPL-2.0. Extend only the prepared Beta source tree."""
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

    for filename in ("RosavioTools.sys.mjs", "RosavioWatchChild.sys.mjs", "RosavioWatchParent.sys.mjs"):
        (actors / filename).write_bytes((HERE / filename).read_bytes())
        change(actors / "moz.build", marker, marker + f'\nFINAL_TARGET_FILES.actors += ["{filename}"]')
    change(registry, 'let JSWINDOWACTORS = {', """let JSWINDOWACTORS = {
  RosavioWatch: {
    parent: {esModuleURI: "resource:///actors/RosavioWatchParent.sys.mjs"},
    child: {esModuleURI: "resource:///actors/RosavioWatchChild.sys.mjs"},
    matches: ["https://*/*"], allFrames: false, safeForUntrustedWebProcess: true,
  },""")
    for path, anchor, extra in [
        ("browser-sets.inc.xhtml", '<commandset id="mainCommandSet">',
         '<command id="cmd_rosavioTools" disabled="true"/>'),
        ("browser-sets.inc.xhtml", '<keyset id="mainKeyset">',
         '<key id="key_rosavioTools" command="cmd_rosavioTools"/>'),
        ("browser-menubar.inc.xhtml", '<menupopup id="menu_ToolsPopup">',
         '<menuitem id="menu_rosavioTools" key="key_rosavioTools" command="cmd_rosavioTools"/>'),
    ]:
        change(content / path, anchor, anchor + "\n    " + extra)
    anchor = '<toolbarbutton id="appMenu-rosavio-actions" class="subviewbutton" label="Schnellaktionen"/>'
    change(content / "appmenu-viewcache.inc.xhtml", anchor, anchor +
           '\n      <toolbarbutton id="appMenu-rosavio-tools" class="subviewbutton"/>')

    files = ("rosavio-tools-loader.js", "rosavio-tools.css", "rosavio-control.js", "rosavio-control.css", "rosavio-control-host.js", "rosavio-control-bar.css")
    for filename in files:
        (content / filename).write_bytes((HERE / filename).read_bytes())
    change(browser / "base/jar.mn", "browser.jar:", "browser.jar:\n" +
           "\n".join(f"        content/browser/{name} (content/{name})" for name in files))

    change(about / "components.conf", "    'rosavio-actions',", "    'rosavio-actions',\n    'rosavio-control',")
    anchor = '    {"rosavio-actions",'
    change(about / "AboutRedirector.cpp", anchor,
           '''    {"rosavio-control", "chrome://browser/content/rosavio-actions.html",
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
           '<script src="chrome://browser/content/rosavio-tools-loader.js"></script>\n'
           '<script src="chrome://browser/content/rosavio-control-host.js"></script>\n' + marker)
    marker = '<link rel="stylesheet" href="chrome://browser/skin/" />'
    change(content / "browser.xhtml", marker, marker +
           '\n  <link rel="stylesheet" href="chrome://browser/content/rosavio-control-bar.css" />'
           '\n  <link rel="stylesheet" href="chrome://browser/content/rosavio-tools.css" />')
    html = content / "rosavio-actions.html"
    marker = '<script defer src="chrome://browser/content/rosavio-actions.js"></script>'
    change(html, marker, '''<link rel="stylesheet" href="chrome://browser/content/rosavio-control.css">
  <script defer src="chrome://browser/content/rosavio-control.js"></script>
  ''' + marker)
    for name, anchor in (("options", '  <div class="layout">'), ("placement", '          <div class="row actions">')):
        change(html, anchor, (HERE / (name + ".html")).read_text(encoding="utf-8") + anchor)
