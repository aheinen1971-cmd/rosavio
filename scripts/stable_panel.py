"""Stable only. Keep the local panel independent of older remote ASRouter translations."""
from pathlib import Path
import re

KEYS = ('header', 'body', 'link-text')
OLD = 'cfr-protections-panel-'
NEW = 'rosavio-protections-panel-'
HEADLESS = 'Services.env.get("ROSAVIO_ISOLATED_HEADLESS") === "1" && Services.env.get("MOZ_HEADLESS") === "1"'
GUARDS = {
    'components/StartupTelemetry.sys.mjs': ('async pinningStatus() {', 'return;'),
    'components/shell/ShellService.sys.mjs': ('async doesAppNeedPin(privateBrowsing = false) {', 'return false;'),
    'components/preferences/config/browser-icon.mjs': ('async function refreshUnlockState() {', 'return;'),
}

def panel(text, reference=False):
    for suffix in KEYS:
        old, new = OLD + suffix, NEW + suffix
        pattern = ('"' + old + '"' if reference else r'(?m)^' + old + r'(?=\s*=)')
        if len(re.findall(pattern, text)) != 1 or new in text:
            raise ValueError('Review changed protection message: ' + old)
        text = re.sub(pattern, '"' + new + '"' if reference else new, text)
    return text

def guard(text, name):
    marker, result = GUARDS[name]
    if text.count(marker) != 1 or 'ROSAVIO_ISOLATED_HEADLESS' in text:
        raise ValueError('Review changed Windows shell check: ' + name)
    indent = '  ' if name.endswith('browser-icon.mjs') else '    '
    return text.replace(marker, marker + '\n' + indent + '// An isolated headless test copy has no registered Windows shortcut.\n' + indent + 'if (' + HEADLESS + ') { ' + result + ' }')

def install(source, translations):
    browser = Path(source) / 'browser'
    files = {browser/'base/content/browser-siteProtections.js': lambda t: panel(t, True),
             browser/'locales/en-US/browser/protectionsPanel.ftl': panel}
    for lang in ('de','fr','es-ES','nl','it','pt-PT','pl','cs','da','sv-SE','nb-NO','fi','tr','uk','el','ja','ko','ar','he'):
        candidates = list((Path(translations)/lang/'browser').rglob('protectionsPanel.ftl'))
        if len(candidates) != 1:
            raise ValueError('Expected one protectionsPanel.ftl for ' + lang)
        files[candidates[0]] = panel
    for name in GUARDS:
        files[browser/name] = lambda t, n=name: guard(t, n)
    pending = {p:fn(p.read_text(encoding='utf8')) for p,fn in files.items()}
    for p,text in pending.items():
        p.write_text(text, encoding='utf8', newline='\n')
