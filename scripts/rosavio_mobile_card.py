"""Use the Rosavio rose while identifying external mobile and enterprise links."""
import re

EXTRA = {
    'ar': ('إدارة المتصفح للمؤسسات ذات متطلبات الأمان العالية.', 'تعرّف على Firefox Enterprise', 'جديد Mozilla', 'استكشف أفكار Mozilla وتقنياتها التجريبية.'),
    'da': ('Browserstyring til organisationer med høje sikkerhedskrav.', 'Læs om Firefox Enterprise', 'Nyt fra Mozilla', 'Udforsk Mozillas idéer og eksperimentelle teknologier.'),
    'uk': ('Керування браузером для організацій з високими вимогами до безпеки.', 'Докладніше про Firefox Enterprise', 'Новинки Mozilla', 'Відкрийте для себе ідеї й експериментальні технології Mozilla.'),
    'fi': ('Selaimen hallinta organisaatioille, joilla on tiukat tietoturvavaatimukset.', 'Lue lisää Firefox Enterprisesta', 'Uutta Mozillalta', 'Tutustu Mozillan ideoihin ja kokeellisiin teknologioihin.'),
}

WHY_FIREFOX = {
    'de': 'Warum steht hier Firefox? Rosavio nutzt die Technik von Firefox, um Webseiten anzuzeigen. Die hier verlinkten Firefox-Produkte stammen von Mozilla.',
    'en-US': 'Why is Firefox listed here? Rosavio uses Firefox technology to display web pages. The Firefox products linked here are from Mozilla.',
    'fr': 'Pourquoi mentionner Firefox ici ? Rosavio utilise la technologie de Firefox pour afficher les pages web. Les produits Firefox présentés ici sont proposés par Mozilla.',
    'es-ES': '¿Por qué aparece Firefox aquí? Rosavio utiliza la tecnología de Firefox para mostrar páginas web. Los productos de Firefox que aparecen aquí son de Mozilla.',
    'nl': 'Waarom staat Firefox hier? Rosavio gebruikt de technologie van Firefox om webpagina’s weer te geven. De Firefox-producten op deze pagina zijn van Mozilla.',
    'it': 'Perché qui compare Firefox? Rosavio usa la tecnologia di Firefox per visualizzare le pagine web. I prodotti Firefox presentati qui sono di Mozilla.',
    'pt-PT': 'Porque é que o Firefox aparece aqui? O Rosavio utiliza a tecnologia do Firefox para apresentar páginas web. Os produtos Firefox apresentados aqui são da Mozilla.',
    'pl': 'Dlaczego pojawia się tu Firefox? Rosavio korzysta z technologii przeglądarki Firefox do wyświetlania stron internetowych. Przedstawione tu produkty Firefox pochodzą od firmy Mozilla.',
    'cs': 'Proč je zde uveden Firefox? Rosavio využívá k zobrazení webových stránek technologii prohlížeče Firefox. Zde uvedené produkty Firefox nabízí Mozilla.',
    'da': 'Hvorfor står der Firefox her? Rosavio bruger teknologi fra Firefox til at vise websider. Firefox-produkterne her kommer fra Mozilla.',
    'sv-SE': 'Varför visas Firefox här? Rosavio använder teknik från Firefox för att visa webbsidor. Firefox-produkterna som visas här kommer från Mozilla.',
    'nb-NO': 'Hvorfor vises Firefox her? Rosavio bruker teknologi fra Firefox til å vise nettsider. Firefox-produktene som vises her, kommer fra Mozilla.',
    'fi': 'Miksi Firefox mainitaan täällä? Rosavio näyttää verkkosivut Firefoxin tekniikalla. Täällä esitellyt Firefox-tuotteet ovat Mozillan.',
    'tr': 'Firefox neden burada görünüyor? Rosavio, web sayfalarını görüntülemek için Firefox teknolojisini kullanır. Burada bağlantıları verilen Firefox ürünleri Mozilla’ya aittir.',
    'uk': 'Чому тут згадано Firefox? Rosavio використовує технології Firefox для відображення вебсторінок. Представлені тут продукти Firefox пропонує Mozilla.',
    'el': 'Γιατί εμφανίζεται εδώ το Firefox; Το Rosavio χρησιμοποιεί την τεχνολογία του Firefox για την προβολή ιστοσελίδων. Τα προϊόντα Firefox που παρουσιάζονται εδώ προέρχονται από τη Mozilla.',
    'ja': 'なぜここに Firefox が表示されるのですか？ Rosavio はウェブページの表示に Firefox の技術を使用しています。ここで紹介する Firefox 製品は Mozilla が提供しています。',
    'ko': '여기에 Firefox가 표시되는 이유는 무엇인가요? Rosavio는 웹 페이지를 표시할 때 Firefox 기술을 사용합니다. 여기서 소개하는 Firefox 제품은 Mozilla에서 제공합니다.',
    'ar': 'لماذا يظهر Firefox هنا؟ يستخدم Rosavio تقنية Firefox لعرض صفحات الويب. منتجات Firefox المرتبطة هنا من تطوير Mozilla.',
    'he': 'למה Firefox מופיע כאן? Rosavio משתמש בטכנולוגיה של Firefox להצגת דפי אינטרנט. מוצרי Firefox המקושרים כאן הם של Mozilla.',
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
    note = WHY_FIREFOX[locale]
    pattern = r'(?m)^more-from-moz-firefox-mobile[ \t]*=[^\n]*(?:\n[ \t]+[^\n]*)*'
    def explain(match):
        card = match.group()
        if note in card:
            return card
        card, count = re.subn(r'(?m)^([ \t]+\.description[ \t]*=[ \t]*)',
                              lambda m: m[1] + note + ' ', card)
        if count != 1:
            raise ValueError('Check Firefox mobile description: '+locale)
        return card
    text, count = re.subn(pattern, explain, text)
    if count != 1:
        raise ValueError('Check Firefox mobile card: '+locale)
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
