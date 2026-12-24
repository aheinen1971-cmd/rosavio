(() => {
  const messages = {
  "de": [
    "Werbeschutz im Test",
    "Wir testen die Vollversion von uBlock Origin für Windows und Linux. Sie blockiert viele Anzeigen und Tracker. Einzelne Anzeigen können sichtbar bleiben.",
    "Wenn eine Seite nicht funktioniert, klicke oben auf das Schild, dann auf den großen Ein-/Aus-Knopf und lade die Seite neu. Die Ausnahme gilt nur für diese Website."
  ],
  "en": [
    "Ad blocking in testing",
    "We’re testing the full version of uBlock Origin for Windows and Linux. It blocks many ads and trackers. Some ads may still appear.",
    "If a site breaks, select the shield in the toolbar, press the large power button and reload. The exception applies only to that site."
  ],
  "fr": [
    "Blocage publicitaire en test",
    "Nous testons la version complète de uBlock Origin pour Windows et Linux. Elle bloque de nombreuses publicités et de nombreux traqueurs. Certaines publicités peuvent encore apparaître.",
    "Si un site fonctionne mal, cliquez sur le bouclier dans la barre d’outils, puis sur le grand bouton marche/arrêt et rechargez la page. Seul ce site sera exempté."
  ],
  "es": [
    "Bloqueo de anuncios en pruebas",
    "Estamos probando la versión completa de uBlock Origin para Windows y Linux. Bloquea muchos anuncios y rastreadores. Aún pueden aparecer algunos anuncios.",
    "Si una página falla, pulsa el escudo de la barra de herramientas, después el botón grande de encendido y recarga la página. La excepción solo se aplica a ese sitio."
  ],
  "nl": [
    "Advertentieblokkering in test",
    "We testen de volledige versie van uBlock Origin voor Windows en Linux. Die blokkeert veel advertenties en trackers. Sommige advertenties kunnen zichtbaar blijven.",
    "Werkt een site niet goed? Klik op het schild in de werkbalk, druk op de grote aan-uitknop en vernieuw de pagina. De uitzondering geldt alleen voor deze site."
  ],
  "it": [
    "Blocco pubblicità in prova",
    "Stiamo provando la versione completa di uBlock Origin per Windows e Linux. Blocca molti annunci e strumenti di tracciamento. Alcuni annunci possono restare visibili.",
    "Se un sito non funziona, fai clic sullo scudo nella barra degli strumenti, premi il grande pulsante di accensione e ricarica la pagina. L’eccezione vale solo per quel sito."
  ],
  "pt-PT": [
    "Bloqueio de anúncios em teste",
    "Estamos a testar a versão completa do uBlock Origin para Windows e Linux. Bloqueia muitos anúncios e rastreadores. Alguns anúncios podem continuar visíveis.",
    "Se um site não funcionar, clique no escudo na barra de ferramentas, prima o botão grande de ligar e desligar e recarregue a página. A exceção aplica-se apenas a esse site."
  ],
  "pl": [
    "Testujemy blokowanie reklam",
    "Testujemy pełną wersję uBlock Origin dla Windows i Linuksa. Blokuje wiele reklam i elementów śledzących. Niektóre reklamy mogą pozostać widoczne.",
    "Jeśli witryna nie działa, kliknij tarczę na pasku narzędzi, potem duży przycisk zasilania i odśwież stronę. Wyjątek dotyczy tylko tej witryny."
  ],
  "cs": [
    "Testování blokování reklam",
    "Testujeme plnou verzi uBlock Origin pro Windows a Linux. Blokuje mnoho reklam a sledovacích prvků. Některé reklamy se mohou stále zobrazovat.",
    "Pokud web nefunguje, klikněte na štít na panelu nástrojů, potom na velké vypínací tlačítko a stránku načtěte znovu. Výjimka platí jen pro tento web."
  ],
  "da": [
    "Annonceblokering under afprøvning",
    "Vi tester den fulde version af uBlock Origin til Windows og Linux. Den blokerer mange annoncer og sporingselementer. Nogle annoncer kan stadig blive vist.",
    "Hvis et websted ikke virker, skal du klikke på skjoldet i værktøjslinjen, trykke på den store tænd/sluk-knap og genindlæse siden. Undtagelsen gælder kun dette websted."
  ],
  "sv-SE": [
    "Annonsblockering testas",
    "Vi testar den fullständiga versionen av uBlock Origin för Windows och Linux. Den blockerar många annonser och spårare. Vissa annonser kan fortfarande visas.",
    "Om en webbplats inte fungerar klickar du på skölden i verktygsfältet, sedan på den stora strömknappen och laddar om sidan. Undantaget gäller bara den webbplatsen."
  ],
  "nb-NO": [
    "Annonseblokkering under testing",
    "Vi tester fullversjonen av uBlock Origin for Windows og Linux. Den blokkerer mange annonser og sporere. Enkelte annonser kan fortsatt vises.",
    "Hvis et nettsted ikke fungerer, klikker du på skjoldet på verktøylinjen, deretter på den store av/på-knappen og laster siden på nytt. Unntaket gjelder bare dette nettstedet."
  ],
  "fi": [
    "Mainosten esto testissä",
    "Testaamme uBlock Originin täysversiota Windowsissa ja Linuxissa. Se estää monia mainoksia ja seurantaelementtejä. Osa mainoksista voi silti näkyä.",
    "Jos sivusto ei toimi, napsauta työkalupalkin kilpeä ja sitten suurta virtapainiketta. Lataa sivu uudelleen. Poikkeus koskee vain tätä sivustoa."
  ],
  "tr": [
    "Reklam engelleme test aşamasında",
    "Windows ve Linux için uBlock Origin’in tam sürümünü test ediyoruz. Birçok reklamı ve izleyiciyi engeller. Bazı reklamlar yine de görünebilir.",
    "Bir site çalışmazsa araç çubuğundaki kalkana, ardından büyük güç düğmesine tıklayın ve sayfayı yenileyin. İstisna yalnızca o site için geçerlidir."
  ],
  "uk": [
    "Тестуємо блокування реклами",
    "Ми тестуємо повну версію uBlock Origin для Windows і Linux. Вона блокує багато рекламних оголошень і трекерів. Деякі оголошення можуть залишатися видимими.",
    "Якщо сайт не працює, натисніть щит на панелі інструментів, потім велику кнопку живлення й оновіть сторінку. Виняток діє лише для цього сайту."
  ],
  "el": [
    "Δοκιμή αποκλεισμού διαφημίσεων",
    "Δοκιμάζουμε την πλήρη έκδοση του uBlock Origin για Windows και Linux. Αποκλείει πολλές διαφημίσεις και ιχνηλάτες. Ορισμένες διαφημίσεις ενδέχεται να παραμένουν ορατές.",
    "Αν ένας ιστότοπος δεν λειτουργεί, πατήστε την ασπίδα στη γραμμή εργαλείων, μετά το μεγάλο κουμπί ενεργοποίησης και ανανεώστε τη σελίδα. Η εξαίρεση ισχύει μόνο για αυτόν τον ιστότοπο."
  ],
  "ja": [
    "広告ブロック機能をテスト中",
    "Windows と Linux 向けに uBlock Origin のフル版をテストしています。多くの広告やトラッカーをブロックしますが、一部の広告は表示されることがあります。",
    "サイトが正常に動作しない場合は、ツールバーの盾アイコンから大きな電源ボタンを押し、ページを再読み込みしてください。例外はそのサイトにだけ適用されます。"
  ],
  "ko": [
    "광고 차단 기능 테스트 중",
    "Windows와 Linux에서 uBlock Origin 정식 버전을 테스트하고 있습니다. 많은 광고와 추적기를 차단하지만 일부 광고는 계속 표시될 수 있습니다.",
    "사이트가 작동하지 않으면 도구 모음의 방패 아이콘을 누르고 큰 전원 버튼을 누른 뒤 페이지를 새로 고치세요. 예외는 해당 사이트에만 적용됩니다."
  ],
  "ar": [
    "حجب الإعلانات قيد الاختبار",
    "نختبر النسخة الكاملة من uBlock Origin لنظامي Windows وLinux. تحجب الكثير من الإعلانات وأدوات التتبع، وقد تظل بعض الإعلانات ظاهرة.",
    "إذا تعطّل موقع، فانقر على الدرع في شريط الأدوات ثم على زر التشغيل الكبير وأعد تحميل الصفحة. ينطبق الاستثناء على هذا الموقع فقط."
  ],
  "he": [
    "חסימת פרסומות בבדיקה",
    "אנחנו בודקים את הגרסה המלאה של uBlock Origin עבור Windows ו־Linux. היא חוסמת פרסומות ורכיבי מעקב רבים. חלק מהפרסומות עדיין עשויות להופיע.",
    "אם אתר אינו פועל, יש ללחוץ על המגן בסרגל הכלים, אחר כך על לחצן ההפעלה הגדול ולטעון את הדף מחדש. החריגה חלה רק על האתר הזה."
  ]
};
  const integrated = {"de": "Vollversion integriert", "en": "Full version included", "fr": "Version complète intégrée", "es": "Versión completa integrada", "nl": "Volledige versie inbegrepen", "it": "Versione completa integrata", "pt-PT": "Versão completa incluída", "pl": "Pełna wersja w zestawie", "cs": "Plná verze je součástí", "da": "Fuld version inkluderet", "sv-SE": "Fullversion ingår", "nb-NO": "Fullversjon inkludert", "fi": "Täysversio mukana", "tr": "Tam sürüm dahil", "uk": "Повну версію вбудовано", "el": "Περιλαμβάνεται η πλήρης έκδοση", "ja": "フル版を搭載", "ko": "전체 버전 포함", "ar": "النسخة الكاملة مدمجة", "he": "הגרסה המלאה כלולה"};
  const questions = {
    "de": [
        "Was blockiert uBlock Origin?",
        "Ausnahmen für einzelne Websites"
    ],
    "en": [
        "What does uBlock Origin block?",
        "Exceptions for individual sites"
    ],
    "fr": [
        "Que bloque uBlock Origin ?",
        "Exceptions par site"
    ],
    "es": [
        "¿Qué bloquea uBlock Origin?",
        "Excepciones por sitio"
    ],
    "nl": [
        "Wat blokkeert uBlock Origin?",
        "Uitzonderingen per website"
    ],
    "it": [
        "Che cosa blocca uBlock Origin?",
        "Eccezioni per singoli siti"
    ],
    "pt-PT": [
        "O que bloqueia o uBlock Origin?",
        "Exceções por site"
    ],
    "pl": [
        "Co blokuje uBlock Origin?",
        "Wyjątki dla poszczególnych witryn"
    ],
    "cs": [
        "Co blokuje uBlock Origin?",
        "Výjimky pro jednotlivé weby"
    ],
    "da": [
        "Hvad blokerer uBlock Origin?",
        "Undtagelser for enkelte websteder"
    ],
    "sv-SE": [
        "Vad blockerar uBlock Origin?",
        "Undantag för enskilda webbplatser"
    ],
    "nb-NO": [
        "Hva blokkerer uBlock Origin?",
        "Unntak for enkeltnettsteder"
    ],
    "fi": [
        "Mitä uBlock Origin estää?",
        "Sivustokohtaiset poikkeukset"
    ],
    "tr": [
        "uBlock Origin neleri engeller?",
        "Siteye özel istisnalar"
    ],
    "uk": [
        "Що блокує uBlock Origin?",
        "Винятки для окремих сайтів"
    ],
    "el": [
        "Τι αποκλείει το uBlock Origin;",
        "Εξαιρέσεις για μεμονωμένους ιστοτόπους"
    ],
    "ja": [
        "uBlock Origin は何をブロックしますか？",
        "サイトごとに例外を設定する"
    ],
    "ko": [
        "uBlock Origin은 무엇을 차단하나요?",
        "사이트별 예외 설정"
    ],
    "ar": [
        "ما الذي يحظره uBlock Origin؟",
        "استثناءات لمواقع محددة"
    ],
    "he": [
        "מה חוסם uBlock Origin?",
        "חריגים לאתרים מסוימים"
    ]
};
  const selector = document.getElementById("ubo-language");
  const copy = document.getElementById("ubo-copy");
  function show(language) {
    const key = Object.keys(messages).find(code =>
      code.split("-")[0] === language.toLowerCase().split("-")[0]) || "de";
    selector.value = copy.lang = key;
    copy.dir = ["he","ar"].includes(key) ? "rtl" : "ltr";
    const text = messages[key].slice();
    const verified = document.querySelectorAll('[data-download-platform][data-shield="verified"]');
    if (verified.length === 2) {
      text[0] = integrated[key] + " · Windows & Linux";
      text[1] = text[1].replace(/^[^.。]*[.。]\s*/u, "");
    }
    const faq = document.getElementById("ubo-faq");
    faq.lang = key;
    faq.dir = copy.dir;
    faq.querySelector("summary span").textContent = questions[key][0];
    faq.querySelector("p").textContent = (verified.length === 2 ? text[0] + " · " : "") + text[1];
    faq.querySelector("a").textContent = questions[key][1];
    copy.querySelectorAll("h3,p").forEach((el,i) => el.textContent = text[i]);
  }
  document.addEventListener("rosavio-beta-checked", () => show(selector.value));
  selector.addEventListener("change", () => show(selector.value));
  show(new URLSearchParams(location.search).get("lang") || navigator.language || "de");
})();
