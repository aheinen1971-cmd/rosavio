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
        "uBlock Origin ist fest in Rosavio Beta eingebaut",
        "Ausnahmen für einzelne Websites",
        "Du musst den Werbeblocker nicht extra installieren."
    ],
    "en": [
        "uBlock Origin is built into Rosavio Beta",
        "Exceptions for individual sites",
        "You don’t need to install it separately."
    ],
    "fr": [
        "uBlock Origin est intégré à Rosavio Beta",
        "Exceptions par site",
        "Vous n’avez pas besoin de l’installer séparément."
    ],
    "es": [
        "uBlock Origin viene integrado en Rosavio Beta",
        "Excepciones por sitio",
        "No necesitas instalarlo por separado."
    ],
    "nl": [
        "uBlock Origin is ingebouwd in Rosavio Beta",
        "Uitzonderingen per website",
        "Je hoeft het niet apart te installeren."
    ],
    "it": [
        "uBlock Origin è integrato in Rosavio Beta",
        "Eccezioni per singoli siti",
        "Non devi installarlo separatamente."
    ],
    "pt-PT": [
        "O uBlock Origin está integrado no Rosavio Beta",
        "Exceções por site",
        "Não precisa de o instalar à parte."
    ],
    "pl": [
        "uBlock Origin jest wbudowany w przeglądarkę Rosavio Beta",
        "Wyjątki dla poszczególnych witryn",
        "Nie musisz go osobno instalować."
    ],
    "cs": [
        "uBlock Origin je součástí prohlížeče Rosavio Beta",
        "Výjimky pro jednotlivé weby",
        "Nemusíte ho instalovat zvlášť."
    ],
    "da": [
        "uBlock Origin er indbygget i Rosavio Beta",
        "Undtagelser for enkelte websteder",
        "Du behøver ikke at installere det separat."
    ],
    "sv-SE": [
        "uBlock Origin är inbyggt i Rosavio Beta",
        "Undantag för enskilda webbplatser",
        "Du behöver inte installera det separat."
    ],
    "nb-NO": [
        "uBlock Origin er innebygd i Rosavio Beta",
        "Unntak for enkeltnettsteder",
        "Du trenger ikke å installere det separat."
    ],
    "fi": [
        "uBlock Origin on sisäänrakennettu Rosavio Beta -selaimeen",
        "Sivustokohtaiset poikkeukset",
        "Sitä ei tarvitse asentaa erikseen."
    ],
    "tr": [
        "uBlock Origin, Rosavio Beta tarayıcısında yerleşik olarak bulunur",
        "Siteye özel istisnalar",
        "Ayrıca kurmanız gerekmez."
    ],
    "uk": [
        "uBlock Origin вбудовано в браузер Rosavio Beta",
        "Винятки для окремих сайтів",
        "Встановлювати його окремо не потрібно."
    ],
    "el": [
        "Το uBlock Origin είναι ενσωματωμένο στο Rosavio Beta",
        "Εξαιρέσεις για μεμονωμένους ιστοτόπους",
        "Δεν χρειάζεται ξεχωριστή εγκατάσταση."
    ],
    "ja": [
        "Rosavio Beta には uBlock Origin が標準搭載されています",
        "サイトごとに例外を設定する",
        "別途インストールする必要はありません。"
    ],
    "ko": [
        "Rosavio Beta에는 uBlock Origin이 기본으로 포함되어 있습니다",
        "사이트별 예외 설정",
        "따로 설치할 필요가 없습니다."
    ],
    "ar": [
        "مانع الإعلانات uBlock Origin مدمج في Rosavio Beta",
        "استثناءات لمواقع محددة",
        "لا تحتاج إلى تثبيته بشكل منفصل."
    ],
    "he": [
        "חוסם הפרסומות uBlock Origin מובנה ב־Rosavio Beta",
        "חריגים לאתרים מסוימים",
        "אין צורך להתקין אותו בנפרד."
    ]
};
  const reasons = {
  "de": [
    "Warum haben wir uns für uBlock Origin entschieden?",
    "uBlock Origin ist weit verbreitet, kostenlos und quelloffen. Die Vollversion blockiert viele Werbeanzeigen und Tracker. Du kannst selbst wählen, welche Filterlisten aktiv sind, und einzelne Websites ausnehmen."
  ],
  "en": [
    "Why did we choose uBlock Origin?",
    "uBlock Origin is widely used, free and open source. The full version blocks many ads and trackers. You can choose which filter lists to use and make exceptions for individual sites."
  ],
  "fr": [
    "Pourquoi avons-nous choisi uBlock Origin ?",
    "uBlock Origin est très utilisé, gratuit et open source. La version complète bloque de nombreuses publicités et de nombreux traqueurs. Vous pouvez choisir les listes de filtres et ajouter des exceptions pour certains sites."
  ],
  "es": [
    "¿Por qué elegimos uBlock Origin?",
    "uBlock Origin es gratuito, de código abierto y muy utilizado. La versión completa bloquea muchos anuncios y rastreadores. Puedes elegir las listas de filtros y añadir excepciones para sitios concretos."
  ],
  "nl": [
    "Waarom hebben we voor uBlock Origin gekozen?",
    "uBlock Origin wordt veel gebruikt, is gratis en heeft een open broncode. De volledige versie blokkeert veel advertenties en trackers. Je kiest zelf de filterlijsten en kunt voor afzonderlijke websites uitzonderingen maken."
  ],
  "it": [
    "Perché abbiamo scelto uBlock Origin?",
    "uBlock Origin è molto diffuso, gratuito e open source. La versione completa blocca molti annunci pubblicitari e sistemi di tracciamento. Puoi scegliere le liste di filtri e aggiungere eccezioni per singoli siti."
  ],
  "pt-PT": [
    "Porque escolhemos o uBlock Origin?",
    "O uBlock Origin é muito utilizado, gratuito e de código aberto. A versão completa bloqueia muitos anúncios e rastreadores. Pode escolher as listas de filtros e criar exceções para sites específicos."
  ],
  "pl": [
    "Dlaczego wybraliśmy uBlock Origin?",
    "uBlock Origin to popularne, bezpłatne rozszerzenie z otwartym kodem źródłowym. Pełna wersja blokuje wiele reklam i elementów śledzących. Możesz wybierać listy filtrów i dodawać wyjątki dla poszczególnych witryn."
  ],
  "cs": [
    "Proč jsme zvolili uBlock Origin?",
    "uBlock Origin je rozšířený, bezplatný a má otevřený zdrojový kód. Plná verze blokuje mnoho reklam a sledovacích prvků. Můžete si vybrat seznamy filtrů a přidat výjimky pro jednotlivé weby."
  ],
  "da": [
    "Hvorfor valgte vi uBlock Origin?",
    "uBlock Origin er udbredt, gratis og har åben kildekode. Den fulde version blokerer mange reklamer og sporingsmekanismer. Du kan vælge filterlister og tilføje undtagelser for enkelte websteder."
  ],
  "sv-SE": [
    "Varför valde vi uBlock Origin?",
    "uBlock Origin är ett populärt gratistillägg med öppen källkod. Den fullständiga versionen blockerar många annonser och spårare. Du kan välja filterlistor och lägga till undantag för enskilda webbplatser."
  ],
  "nb-NO": [
    "Hvorfor valgte vi uBlock Origin?",
    "uBlock Origin er mye brukt, er gratis og har åpen kildekode. Fullversjonen blokkerer mange annonser og sporere. Du kan velge filterlister og legge til unntak for enkelte nettsteder."
  ],
  "fi": [
    "Miksi valitsimme uBlock Originin?",
    "uBlock Origin on suosittu ja maksuton avoimen lähdekoodin laajennus. Täysi versio estää monia mainoksia ja seurantaohjelmia. Voit valita suodatinlistat ja lisätä sivustokohtaisia poikkeuksia."
  ],
  "tr": [
    "Neden uBlock Origin’i seçtik?",
    "uBlock Origin yaygın olarak kullanılan, ücretsiz ve açık kaynaklı bir eklentidir. Tam sürüm birçok reklamı ve izleyiciyi engeller. Filtre listelerini seçebilir ve belirli siteler için istisnalar ekleyebilirsin."
  ],
  "uk": [
    "Чому ми обрали uBlock Origin?",
    "uBlock Origin — популярне безкоштовне розширення з відкритим кодом. Повна версія блокує багато реклами й елементів стеження. Ви можете вибирати списки фільтрів і додавати винятки для окремих сайтів."
  ],
  "el": [
    "Γιατί επιλέξαμε το uBlock Origin;",
    "Το uBlock Origin είναι δημοφιλές, δωρεάν και ανοιχτού κώδικα. Η πλήρης έκδοση αποκλείει πολλές διαφημίσεις και ιχνηλάτες. Μπορείτε να επιλέξετε λίστες φίλτρων και να προσθέσετε εξαιρέσεις για συγκεκριμένους ιστοτόπους."
  ],
  "ja": [
    "なぜ uBlock Origin を選んだのですか？",
    "uBlock Origin は広く使われている無料のオープンソース拡張機能です。通常版は多くの広告やトラッカーをブロックします。使うフィルターリストを自分で選び、サイトごとに例外を設定できます。"
  ],
  "ko": [
    "uBlock Origin을 선택한 이유는 무엇인가요?",
    "uBlock Origin은 널리 쓰이는 무료 오픈 소스 확장 기능입니다. 전체 버전은 많은 광고와 추적기를 차단합니다. 사용할 필터 목록을 직접 선택하고 사이트별로 예외를 설정할 수 있습니다."
  ],
  "ar": [
    "لماذا اخترنا uBlock Origin؟",
    "إضافة uBlock Origin واسعة الانتشار ومجانية ومفتوحة المصدر. تحظر النسخة الكاملة الكثير من الإعلانات وأدوات التتبع. يمكنك اختيار قوائم التصفية وإضافة استثناءات لمواقع محددة."
  ],
  "he": [
    "למה בחרנו ב־uBlock Origin?",
    "התוסף uBlock Origin נפוץ, חינמי ובעל קוד פתוח. הגרסה המלאה חוסמת פרסומות ורכיבי מעקב רבים. אפשר לבחור רשימות סינון ולהגדיר חריגים לאתרים מסוימים."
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
    const verified = document.querySelectorAll('[data-shield="verified"]');
    if (verified.length === 2) {
      text[0] = integrated[key] + " · Windows & Linux";
      text[1] = text[1].replace(/^[^.。]*[.。]\s*/u, "");
    }
    const faq = document.getElementById("ubo-faq");
    const reason = document.getElementById("ubo-reason");
    if (reason) {
      reason.lang = key;
      reason.dir = copy.dir;
      reason.querySelector("summary span").textContent = reasons[key][0];
      reason.querySelector("p").textContent = reasons[key][1];
    }
    faq.lang = key;
    faq.dir = copy.dir;
    faq.querySelector("summary span").textContent = questions[key][0];
    faq.querySelector("p").textContent = questions[key][2] + " " + integrated[key] + " · Windows & Linux. " + messages[key][1].replace(/^[^.。]*[.。]\s*/u, "");
    faq.querySelector("a").textContent = questions[key][1];
    copy.querySelectorAll("h3,p").forEach((el,i) => el.textContent = text[i]);
  }
  document.addEventListener("rosavio-beta-checked", () => show(selector.value));
  selector.addEventListener("change", () => show(selector.value));
  show(new URLSearchParams(location.search).get("lang") || navigator.language || "de");
})();
