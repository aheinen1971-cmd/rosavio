"""Use the Rosavio rose while identifying external mobile and enterprise links."""
import re

EXTRA = {
    'ar': ('إدارة المتصفح للمؤسسات ذات متطلبات الأمان العالية.', 'تعرّف على Firefox Enterprise', 'جديد Mozilla', 'استكشف أفكار Mozilla وتقنياتها التجريبية.'),
    'da': ('Browserstyring til organisationer med høje sikkerhedskrav.', 'Læs om Firefox Enterprise', 'Nyt fra Mozilla', 'Udforsk Mozillas idéer og eksperimentelle teknologier.'),
    'uk': ('Керування браузером для організацій з високими вимогами до безпеки.', 'Докладніше про Firefox Enterprise', 'Новинки Mozilla', 'Відкрийте для себе ідеї й експериментальні технології Mozilla.'),
    'fi': ('Selaimen hallinta organisaatioille, joilla on tiukat tietoturvavaatimukset.', 'Lue lisää Firefox Enterprisesta', 'Uutta Mozillalta', 'Tutustu Mozillan ideoihin ja kokeellisiin teknologioihin.'),
}

def mobile_label(text, locale):
    def adjust(match):
        key, block = match.group(1), match.group()
        for term, name in [('relay-brand-name','Firefox Relay'),('firefox-enterprise-brand-name','Firefox Enterprise'),
                           ('vendor-short-name','Mozilla'),('brand-product-name','Firefox')]:
            block = re.sub(r'\{ -'+term+r'(?:\([^}]*\))? \}',name,block)
        return block
    text = re.sub(r'(?m)^more-from-moz-(firefox-mobile|firefox-relay|firefox-enterprise|new-products)[^\n]*(?:\n[ \t]+.*)*',adjust,text)
    if locale == 'de':
        text = text.replace('.label = Mozilla neue Produkte', '.label = Neues von Mozilla').replace('Entdecken Sie unsere neuesten Ideen und experimentellen Technologien.', 'Entdecken Sie neue Ideen und experimentelle Technologien von Mozilla.')
    if locale in EXTRA:
        desc, link, title, info = EXTRA[locale]
        for key, value in {
            'firefox-enterprise-card': '.label = Firefox Enterprise\n    .description = ' + desc,
            'firefox-enterprise-box-link': '.label = ' + link,
            'new-products-card2': '.label = ' + title + '\n    .description = ' + info,
        }.items():
            if not re.search(r'(?m)^more-from-moz-' + key + r'\s*=', text):
                text += '\nmore-from-moz-' + key + ' =\n    ' + value + '\n'
    return text

def mobile_icon(text):
    old = 'chrome://browser/content/logos/firefox.svg'
    new = 'chrome://branding/content/icon32.png'
    if text.count(old) + text.count(new) != 1 or 'more-from-moz-firefox-mobile' not in text:
        raise ValueError('Review mobile promotion before replacing its icon')
    return text.replace(old, new)

# Only these messages refer to the mobile Firefox app, not the desktop host.
MOBILE_MESSAGES = {
    'appmenu.ftl': ['fxa-menu-get-firefox-mobile'],
    'firefoxView.ftl': ['firefoxview-syncedtabs-adddevice-primarybutton',
                        'firefoxview-syncedtabs-adddevice-description-3'],
    'ipProtection.ftl': ['ipprotection-android-promo-callout-description'],
    'newtab.ftl': ['newtab-download-mobile-highlight-title',
                   'newtab-download-mobile-highlight-image'],
    'onboarding.ftl': ['mr2022-onboarding-mobile-download-cta-text',
                       'mr2022-onboarding-no-mobile-download-cta-text',
                       'mr2022-onboarding-mobile-download-image-alt',
                       'desktop-to-mobile-subtitle', 'desktop-to-mobile-qr-code-alt',
                       'hnt-card-mobile-body'],
    'aboutdebugging.ftl': ['about-debugging-browser-version-too-old-fennec'],
}

def mobile_references(name, text):
    keys = MOBILE_MESSAGES.get(name)
    if not keys:
        return text
    def fix(match):
        block = match.group()
        if name == 'aboutdebugging.ftl':
            # The first browser in this diagnostic is the desktop debugger.
            return block.replace('Rosavio','Firefox').replace('Firefox','Rosavio',1)
        block = re.sub(r'\{\s*-brand-(?:product|short|shorter)-name(?:\([^}]*\))?\s*\}', 'Firefox', block)
        return block.replace('Rosavio', 'Firefox')
    return re.sub(r'(?m)^(?:'+'|'.join(keys)+r')[ \t]*=[^\n]*(?:\n[ \t]+[^\n]*)*', fix, text)


def classic_menu_text(name, text, locale):
    """Only change the built-in desktop view and fresh-profile bookmarks."""
    if name == 'default-bookmarks.ftl' and locale == 'en-US':
        return re.sub(r'(?m)^(default-bookmarks-firefox-heading = )Mozilla Firefox$',
                      r'\1Rosavio', text)
    if name == 'firefoxView.ftl' and locale in ('cs', 'pl', 'en-US'):
        label = {'cs': 'Přehled Rosavio', 'pl': 'Przegląd Rosavio',
                 'en-US': 'Rosavio View'}[locale]
        text, count = re.subn(r'(?m)^(menu-tools-firefox-view\s*=\s*\.label\s*=\s*)(?:\{ -firefoxview-brand-name \}|'
                              + re.escape(label) + r')$', lambda m: m[1]+label, text)
        if count != 1:
            raise ValueError('Check desktop View menu translation: '+locale)
    return text
