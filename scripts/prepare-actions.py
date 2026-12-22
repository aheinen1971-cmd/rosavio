"""Integrate the eight stable shortcut slots in Firefox's native key editor."""
from pathlib import Path
import sys

browser = Path(sys.argv[1]) / 'browser'
content = browser / 'base/content'
assets = Path(__file__).with_name('rosavio-pages')
slots = range(1, 9)


def insert(path, anchor, block):
    old = path.read_text(encoding='utf-8')
    if block in old:
        return
    if old.count(anchor) != 1:
        raise SystemExit(f'Quick actions: unexpected Firefox anchor in {path}: {anchor}')
    path.write_text(old.replace(anchor, anchor + '\n' + block, 1), encoding='utf-8')


for name in ['rosavio-actions.html', 'rosavio-actions.css', 'rosavio-actions.js',
             'rosavio-actions-l10n.js', 'rosavio-actions-menu.js']:
    (content / name).write_bytes((assets / name).read_bytes())
    insert(browser / 'base/jar.mn', 'browser.jar:',
           f'        content/browser/{name} (content/{name})')

for name in ['RosavioActionsParent', 'RosavioActionsChild', 'RosavioActionEngine']:
    filename = name + '.sys.mjs'
    (browser / 'actors' / filename).write_bytes((assets / filename).read_bytes())
    insert(browser / 'actors/moz.build',
           'FINAL_TARGET_FILES.actors += ["RosavioWorkspaceChild.sys.mjs"]',
           f'FINAL_TARGET_FILES.actors += ["{filename}"]')

insert(browser / 'components/DesktopActorRegistry.sys.mjs', 'let JSWINDOWACTORS = {', '''
  RosavioActions: {
    parent: {esModuleURI: "resource:///actors/RosavioActionsParent.sys.mjs"},
    child: {esModuleURI: "resource:///actors/RosavioActionsChild.sys.mjs", events: {
      RosavioActionsRead: {wantUntrusted: true, capture: true},
      RosavioActionsSave: {wantUntrusted: true, capture: true},
      RosavioActionsKeys: {wantUntrusted: true, capture: true},
      RosavioActionsKeyboard: {wantUntrusted: true, capture: true},
    }},
    matches: ["about:rosavio-actions"],
    allFrames: false, safeForUntrustedWebProcess: true,
  },''')
insert(browser / 'components/about/AboutRedirector.cpp',
       'static const RedirEntry kRedirMap[] = {', '''    {"rosavio-actions", "chrome://browser/content/rosavio-actions.html",
     nsIAboutModule::URI_SAFE_FOR_UNTRUSTED_CONTENT |
     nsIAboutModule::URI_MUST_LOAD_IN_CHILD | nsIAboutModule::ALLOW_SCRIPT},''')
insert(browser / 'components/about/components.conf', 'pages = [', "    'rosavio-actions',")
insert(content / 'browser.xhtml', '<script src="chrome://browser/content/rosavio-tools-menu.js"></script>',
       '<script src="chrome://browser/content/rosavio-actions-menu.js"></script>')
insert(content / 'appmenu-viewcache.inc.xhtml',
       '<toolbarbutton id="appMenu-rosavio-home" class="subviewbutton" label="Meine Startseite"/>',
       '<toolbarbutton id="appMenu-rosavio-actions" class="subviewbutton" label="Schnellaktionen"/>')

# A menuitem[key] below main-menubar is discoverable in CustomKeysParent.getKeys().
# Leave the keys blank so Firefox owns assignment, conflict detection and reset.
insert(content / 'browser-sets.inc.xhtml', '<commandset id="mainCommandSet">',
       '\n'.join(f'    <command id="cmd_rosavioAction{i}" disabled="true"/>' for i in slots))
insert(content / 'browser-sets.inc.xhtml', '<keyset id="mainKeyset">',
       '\n'.join(f'    <key id="key_rosavioAction{i}" command="cmd_rosavioAction{i}"/>' for i in slots))
items = '\n'.join(f'          <menuitem id="menu_rosavioAction{i}" label="Rosavio {i}" '
                  f'key="key_rosavioAction{i}" command="cmd_rosavioAction{i}"/>' for i in slots)
insert(content / 'browser-menubar.inc.xhtml', '<menupopup id="menu_ToolsPopup">', f'''      <menu id="rosavio-actions-menu" label="Schnellaktionen">
        <menupopup>
          <menuitem id="rosavio-actions-manage" label="Schnellaktionen …"/>
          <menuitem id="rosavio-actions-keyboard" label="Tastenkombinationen …"/>
          <menuseparator/>
{items}
        </menupopup>
      </menu>''')
