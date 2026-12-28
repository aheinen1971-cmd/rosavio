"""Scoped Fluent overrides for Rosavio. No preference or action changes."""
import json
import re
from pathlib import Path

HERE = Path(__file__).parent
COPY = json.loads((HERE / 'settings-copy.json').read_bytes())
LANGS = json.loads((HERE / 'rosavio-pages/rosavio-workspace-locales.json').read_bytes())
if set(COPY) != set(LANGS):
    raise ValueError('Missing Rosavio settings language')

FILES = {'preferences.ftl','onboarding.ftl','firefoxView.ftl','fxaPairDevice.ftl',
         'protections.ftl','aboutdebugging.ftl'}
ROSE = 'chrome://branding/content/icon32.png'


def icons(text):
    return text.replace('chrome://browser/skin/sidebar/firefox.svg', ROSE).replace(
        'chrome://browser/skin/preferences/mozilla-16.svg', ROSE).replace('chrome://browser/skin/window-firefox.svg', ROSE)


def rewrite(text, key, value=None, **attrs):
    # Preserve unrelated attributes (including search terms and access keys).
    rx = re.compile(r'(?m)^'+re.escape(key)+r' *=[^\n]*(?:\n[ \t]+[^\n]*)*')
    old = rx.findall(text)
    if len(old) != 1:
        raise ValueError('Check settings message: '+key)
    parts = re.split(r'(?m)^[ \t]+\.([\w-]+) *= *', old[0])
    fields = dict(zip(parts[1::2], parts[2::2]))
    if set(attrs) - fields.keys():
        raise ValueError('Check settings attributes: '+key)
    fields.update(attrs)
    header = parts[0].rstrip() if value is None else key+' = '+value
    block = header+''.join('\n    .'+k+' = '+v.rstrip() for k,v in fields.items())
    return rx.sub(lambda m: block, text)


def localize(name, text, lang):
    if name not in FILES:
        return text
    c = COPY[lang]
    if name == 'firefoxView.ftl':
        key = 'firefoxview-syncedtabs-adddevice-description-3'
        if not re.search('(?m)^'+key+' *=', text):
            if lang not in ('ar','da') or len(re.findall('(?m)^'+key[:-1]+'2 *=',text)) != 1:
                raise ValueError('Missing Firefox View description: '+lang)
            text += '\n'+key+' = '+c['devices']+'\n'
        return rewrite(text, key, c['devices']+' · <a data-l10n-name="url">'+c['connect']+'</a>')
    if name == 'onboarding.ftl':
        k = 'hnt-card-mobile-primary-button2'
        if 'onboarding-' not in text and k not in text:
            return text
        if lang in ('uk','ar') and not re.search('(?m)^'+k+' *=', text):
            text += '\n'+k+' = '+c['mobile']+'\n'
        return rewrite(text, k, c['mobile'])
    if name != 'preferences.ftl':
        key = {'protections.ftl':'mobile-app-links', 'fxaPairDevice.ftl':'fxa-qrcode-pair-step1',
               'aboutdebugging.ftl':'about-debugging-setup-usb-step-enable-debug-firefox2'}[name]
        def external(m):
            s = re.sub(r'\{ -brand-(?:product|short)-name(?:\([^}]*\))? \}', 'Firefox', m[0])
            return s.replace('Rosaviou','Firefox').replace('Rosavio','Firefox')
        return re.sub(r'(?m)^'+key+r' *=[^\n]*(?:\n[ \t]+[^\n]*)*',external,text)
    if not re.search(r'(?m)^browser-language-heading *=', text):
        return text  # unrelated preferences.ftl
    if lang in ('en-US','pl'):
        text = re.sub(r'\{ -firefoxlabs-brand-name(?:\([^}]*\))? \}', 'Rosavio Labs', text)
        text = re.sub(r'\{ -firefox-home-brand-name(?:\([^}]*\))? \}',
                      'Rosavio Home' if lang == 'en-US' else 'stronę startową Rosavio',text)
        if lang == 'pl':
            text = rewrite(text,'home-mode-choice-default-fx',label='Strona startowa Rosavio (domyślnie)')
    language = c['language'].replace('%', str(len(LANGS)))
    for k,v in {'choose-browser-language-description':language,
                'preferences-ai-controls-description':c['ai'],
                'collection-backlogged-crash-reports-description':c['crash']}.items():
        if k == 'collection-backlogged-crash-reports-description' and not re.search('(?m)^'+k+' *=',text):
            continue  # Firefox 163 uses the mandatory .description below.
        text = rewrite(text,k,v)
    changes = {
        'nimbus-rollouts':dict(label=c['remote']),
        'browser-language-heading':dict(description=language),
        'browser-language-fallback-label':dict(description=c['fallback']),
        'account-placeholder2':dict(description=c['sync']),
        'support-share-ideas':dict(label='Mozilla Connect'),
        'newsletter-settings-heading':dict(label=c['newsletter'],description=c['newsletterInfo']),
        'addressbar-header-firefox-suggest-2':dict(description=c['suggestions']),
        'addressbar-locbar-suggest-sponsored-option-2':dict(description=c['sponsored']),
        'data-collection':dict(label=c['data'],description=c['dataInfo']),
        'data-collection-health-report':dict(label=c['health'],description=c['healthInfo']),
        'data-collection-health-report-telemetry-disabled':dict(message=c['disabled']),
        'data-collection-run-studies':dict(label=c['studies'],description=c['studiesInfo']),
        'data-collection-studies-link':dict(label=c['viewStudies']),
        'data-collection-backlogged-crash-reports':dict(description=c['crash']),
        'data-collection-usage-ping':dict(label=c['usage'],description=c['usageInfo']),
        'preferences-privacy-relay-available':dict(label=c['relay']),
    }
    if lang == 'da' and 'preferences-privacy-relay-available =' not in text:
        text += '\npreferences-privacy-relay-available =\n    .label = Firefox Relay\n    .description = Skjul din rigtige mailadresse for at beskytte din indbakke mod spam.\n'
    if lang in ('fi','ar','uk') and 'newsletter-settings-heading =' not in text:
        text += '\nnewsletter-settings-heading =\n    .label = Firefox\n    .description = Mozilla\n'
    if 'data-collection-health-report-disabled =' in text:
        changes['data-collection-health-report-disabled'] = dict(label=c['health'])
    for k,attrs in changes.items():
        text = rewrite(text,k,**attrs)
    return text
