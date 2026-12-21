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
