
;(() => {
  const links = document.getElementById("links");
  if (!links || document.getElementById("home-panel").hidden) return;
  const labels = {"de": "Meine Webseiten durchsuchen", "en-US": "Search my sites", "fr": "Rechercher dans mes sites", "es-ES": "Buscar en mis sitios", "nl": "Mijn websites doorzoeken", "it": "Cerca tra i miei siti", "pt-PT": "Pesquisar nos meus sites", "pl": "Przeszukaj moje strony", "cs": "Prohledat moje weby", "da": "Søg på mine websteder", "sv-SE": "Sök bland mina webbplatser", "nb-NO": "Søk i mine nettsteder", "fi": "Hae omista sivustoista", "tr": "Sitelerimde ara", "uk": "Пошук серед моїх сайтів", "el": "Αναζήτηση στους ιστοτόπους μου", "ja": "自分のサイトを検索", "ko": "내 사이트 검색", "ar": "البحث في مواقعي", "he": "חיפוש באתרים שלי"};
  const input = document.createElement("input");
  input.type = "search";
  input.id = "rv-link-search";
  input.autocomplete = "off";
  input.placeholder = labels[document.documentElement.lang] || labels["en-US"];
  input.setAttribute("aria-label", input.placeholder);
  const count = document.createElement("output");
  count.setAttribute("for",input.id);
  count.setAttribute("aria-live","polite");
  links.before(input,count);
  const fold = value => value.normalize("NFC").toLocaleLowerCase(document.documentElement.lang);
  function filter() {
    const term = fold(input.value.trim());
    let matches = 0;
    for (const row of links.children) {
      const link = row.querySelector("a");
      row.hidden = !!term && !!link && !fold(link.textContent+" "+link.href).includes(term);
      if (!row.hidden) matches++;
    }
    count.textContent = term ? matches+" / "+links.childElementCount : "";
  }
  input.addEventListener("input",filter);
  new MutationObserver(filter).observe(links,{childList:true});
})();

;(() => {
  const words = {"de": ["Frohes neues Jahr 2027!", "2026 kam die blaue Beta zur roten Rose. PDF Digital bekam einen eigenen KI-Assistenten.", "2027 wollen wir den Browserstart beschleunigen und die lokale KI weiter verbessern.", "Was ist neu?", "Status", "Danke, dass du Rosavio Beta nutzt. Ich wünsche dir für 2027 Gesundheit, Glück und viel Zeit für die Menschen, die dir am Herzen liegen."], "en": ["Happy New Year 2027!", "In 2026, the blue Beta joined the red rose. PDF Digital gained its own AI assistant.", "In 2027 we aim to speed up browser startup and improve local AI.", "What’s new?", "Status", "Thank you for using Rosavio Beta. I wish you good health, happiness and plenty of time with the people you love in 2027."], "fr": ["Bonne année 2027 !", "En 2026, la bêta bleue a rejoint la rose rouge. PDF Digital a reçu son propre assistant IA.", "En 2027, nous voulons accélérer le démarrage du navigateur et améliorer l’IA locale.", "Nouveautés", "État", "Merci d’utiliser Rosavio Beta. Pour 2027, je vous souhaite une bonne santé, du bonheur et beaucoup de temps avec vos proches."], "es": ["¡Feliz 2027!", "En 2026, la Beta azul se unió a la rosa roja. PDF Digital incorporó su propio asistente de IA.", "En 2027 queremos acelerar el inicio del navegador y mejorar la IA local.", "Novedades", "Estado", "Gracias por usar Rosavio Beta. Te deseo salud, felicidad y mucho tiempo con tus seres queridos en 2027."], "nl": ["Gelukkig nieuwjaar 2027!", "In 2026 kwam de blauwe bèta naast de rode roos. PDF Digital kreeg een eigen AI-assistent.", "In 2027 willen we de browser sneller laten starten en lokale AI verbeteren.", "Wat is er nieuw?", "Status", "Bedankt dat je Rosavio Beta gebruikt. Ik wens je in 2027 een goede gezondheid, veel geluk en volop tijd voor je dierbaren."], "it": ["Buon 2027!", "Nel 2026 la Beta blu ha affiancato la rosa rossa. PDF Digital ha introdotto il proprio assistente IA.", "Nel 2027 vogliamo velocizzare l’avvio del browser e migliorare l’IA locale.", "Novità", "Stato", "Grazie per aver scelto Rosavio Beta. Per il 2027 ti auguro salute, felicità e tanto tempo con le persone che ami."], "pt": ["Feliz 2027!", "Em 2026, a Beta azul juntou-se à rosa vermelha. O PDF Digital ganhou o seu próprio assistente de IA.", "Em 2027 queremos acelerar o arranque do navegador e melhorar a IA local.", "Novidades", "Estado", "Obrigado por usar o Rosavio Beta. Desejo-lhe saúde, felicidade e muito tempo com quem mais ama em 2027."], "pl": ["Szczęśliwego roku 2027!", "W 2026 roku do czerwonej róży dołączyła niebieska Beta. PDF Digital zyskał własnego asystenta AI.", "W 2027 roku chcemy przyspieszyć uruchamianie przeglądarki i ulepszyć lokalną AI.", "Co nowego?", "Stan", "Dziękuję za korzystanie z programu Rosavio Beta. Życzę Ci zdrowia, szczęścia i wielu chwil z bliskimi w 2027 roku."], "cs": ["Šťastný nový rok 2027!", "V roce 2026 se k červené růži přidala modrá Beta. PDF Digital získal vlastního asistenta AI.", "V roce 2027 chceme zrychlit spouštění prohlížeče a vylepšit místní AI.", "Co je nového?", "Stav", "Děkuji, že používáte Rosavio Beta. Do roku 2027 vám přeji zdraví, štěstí a spoustu času s vašimi blízkými."], "da": ["Godt nytår 2027!", "I 2026 fik den røde rose selskab af den blå Beta. PDF Digital fik sin egen AI-assistent.", "I 2027 vil vi gøre browserens opstart hurtigere og forbedre den lokale AI.", "Nyheder", "Status", "Tak, fordi du bruger Rosavio Beta. Jeg ønsker dig et godt helbred, glæde og masser af tid med dine kære i 2027."], "sv": ["Gott nytt år 2027!", "Under 2026 fick den röda rosen sällskap av den blå betan. PDF Digital fick en egen AI-assistent.", "Under 2027 vill vi snabba upp webbläsarens start och förbättra lokal AI.", "Nyheter", "Status", "Tack för att du använder Rosavio Beta. Jag önskar dig god hälsa, lycka och mycket tid med dina nära och kära under 2027."], "nb": ["Godt nytt år 2027!", "I 2026 fikk den røde rosen selskap av den blå betaen. PDF Digital fikk sin egen KI-assistent.", "I 2027 vil vi få nettleseren til å starte raskere og forbedre lokal KI.", "Hva er nytt?", "Status", "Takk for at du bruker Rosavio Beta. Jeg ønsker deg god helse, glede og god tid med dem du er glad i i 2027."], "fi": ["Hyvää uutta vuotta 2027!", "Vuonna 2026 punaisen ruusun rinnalle tuli sininen Beta. PDF Digital sai oman tekoälyavustajan.", "Vuonna 2027 haluamme nopeuttaa selaimen käynnistymistä ja parantaa paikallista tekoälyä.", "Uutta", "Tila", "Kiitos, että käytät Rosavio Beta-sovellusta. Toivotan sinulle vuodelle 2027 terveyttä, onnea ja paljon aikaa läheistesi kanssa."], "tr": ["Mutlu yıllar 2027!", "2026’da kırmızı güle mavi Beta katıldı. PDF Digital kendi yapay zekâ asistanına kavuştu.", "2027’de tarayıcının açılışını hızlandırmayı ve yerel yapay zekâyı geliştirmeyi hedefliyoruz.", "Yenilikler", "Durum", "Rosavio Beta kullandığın için teşekkürler. 2027’de sana sağlık, mutluluk ve sevdiklerinle geçireceğin bolca zaman diliyorum."], "uk": ["З Новим 2027 роком!", "У 2026 році до червоної троянди приєдналася синя бета-версія. PDF Digital отримав власного ШІ-помічника.", "У 2027 році ми хочемо прискорити запуск браузера та вдосконалити локальний ШІ.", "Що нового?", "Стан", "Дякую, що користуєтеся Rosavio Beta. Бажаю вам у 2027 році здоров’я, щастя й багато часу з близькими."], "el": ["Καλή χρονιά 2027!", "Το 2026 η μπλε Beta προστέθηκε δίπλα στο κόκκινο τριαντάφυλλο. Το PDF Digital απέκτησε δικό του βοηθό ΤΝ.", "Το 2027 θέλουμε να επιταχύνουμε την εκκίνηση του προγράμματος περιήγησης και να βελτιώσουμε την τοπική ΤΝ.", "Τι νέο υπάρχει;", "Κατάσταση", "Ευχαριστώ που χρησιμοποιείτε το Rosavio Beta. Σας εύχομαι υγεία, ευτυχία και άφθονο χρόνο με τους αγαπημένους σας το 2027."], "ja": ["2027年、明けましておめでとうございます！", "2026年は赤いバラに青いベータ版が加わり、PDF Digital に専用の AI アシスタントが登場しました。", "2027年はブラウザーの起動を高速化し、ローカル AI の改善を目指します。", "新機能", "状態", "Rosavio Beta をお使いいただきありがとうございます。2027年が健やかで幸せな一年となり、大切な人とたくさんの時間を過ごせますように。"], "ko": ["2027년 새해 복 많이 받으세요!", "2026년에는 빨간 장미에 파란 베타가 더해졌고 PDF Digital에 전용 AI 도우미가 생겼습니다.", "2027년에는 브라우저 시작 속도를 높이고 로컬 AI를 개선할 계획입니다.", "새로운 기능", "상태", "Rosavio Beta를 이용해 주셔서 감사합니다. 2027년에도 건강하고 행복하시며 소중한 분들과 많은 시간을 보내시길 바랍니다."], "ar": ["عام 2027 سعيد!", "في عام 2026 انضمت النسخة التجريبية الزرقاء إلى الوردة الحمراء، وحصل PDF Digital على مساعد ذكاء اصطناعي خاص به.", "في عام 2027 نهدف إلى تسريع بدء المتصفح وتحسين الذكاء الاصطناعي المحلي.", "ما الجديد؟", "الحالة", "شكرًا لاستخدامك ⁨Rosavio Beta⁩. أتمنى لك في عام 2027 الصحة والسعادة والكثير من الوقت مع من تحب."], "he": ["שנת 2027 טובה!", "בשנת 2026 הצטרפה גרסת הבטא הכחולה לוורד האדום, וליישום PDF Digital נוסף עוזר בינה מלאכותית משלו.", "בשנת 2027 נשאף להאיץ את הפעלת הדפדפן ולשפר את הבינה המלאכותית המקומית.", "מה חדש?", "מצב", "תודה על השימוש ב־⁨Rosavio Beta⁩. אני מאחל לך בריאות, אושר והרבה זמן עם האנשים היקרים לך בשנת 2027."]};
  const root = document.documentElement;
  const host = document.querySelector("#home-panel");
  if (!host || host.hidden || document.getElementById("rv-2027")) return;
  const start = new Date(2027,0,1).getTime(), end = new Date(2027,0,8).getTime();
  let timer, card, key;
  const studioLabels = {
  "de": [
    "Designstudio",
    "Leuchtstärke",
    "Schnellstart",
    "An die erste Stelle",
    "Jahresrückblick",
    "Sanfte Animationen",
    "Blaue Polarlichter",
    "Tiefes Nachtblau",
    "Helles Glas"
  ],
  "en": [
    "Design studio",
    "Glow intensity",
    "Quick launch",
    "Move to first position",
    "Year in review",
    "Gentle animations",
    "Blue northern lights",
    "Deep midnight blue",
    "Light glass"
  ],
  "fr": [
    "Studio de création",
    "Intensité de la lueur",
    "Accès rapide",
    "Placer en premier",
    "Bilan de l’année",
    "Animations douces",
    "Aurores boréales bleues",
    "Bleu nuit profond",
    "Verre clair"
  ],
  "es": [
    "Estudio de diseño",
    "Intensidad del brillo",
    "Acceso rápido",
    "Mover al primer lugar",
    "Resumen del año",
    "Animaciones suaves",
    "Auroras boreales azules",
    "Azul noche intenso",
    "Cristal claro"
  ],
  "nl": [
    "Ontwerpstudio",
    "Gloedsterkte",
    "Snel starten",
    "Vooraan plaatsen",
    "Jaaroverzicht",
    "Subtiele animaties",
    "Blauw noorderlicht",
    "Diep nachtblauw",
    "Helder glas"
  ],
  "it": [
    "Studio di design",
    "Intensità del bagliore",
    "Avvio rapido",
    "Sposta al primo posto",
    "Riepilogo dell’anno",
    "Animazioni delicate",
    "Aurora boreale blu",
    "Blu notte intenso",
    "Vetro chiaro"
  ],
  "pt": [
    "Estúdio de design",
    "Intensidade do brilho",
    "Acesso rápido",
    "Mover para o início",
    "Resumo do ano",
    "Animações suaves",
    "Auroras boreais azuis",
    "Azul noturno profundo",
    "Vidro claro"
  ],
  "pl": [
    "Studio wyglądu",
    "Intensywność poświaty",
    "Szybki start",
    "Przenieś na początek",
    "Podsumowanie roku",
    "Łagodne animacje",
    "Błękitna zorza polarna",
    "Głęboki granat",
    "Jasne szkło"
  ],
  "cs": [
    "Studio vzhledu",
    "Intenzita záře",
    "Rychlý přístup",
    "Přesunout na první místo",
    "Ohlédnutí za rokem",
    "Jemné animace",
    "Modrá polární záře",
    "Půlnoční modř",
    "Světlé sklo"
  ],
  "da": [
    "Designstudio",
    "Glødens styrke",
    "Hurtig adgang",
    "Flyt til første plads",
    "Året der gik",
    "Bløde animationer",
    "Blåt nordlys",
    "Dyb midnatsblå",
    "Lyst glas"
  ],
  "sv": [
    "Designstudio",
    "Ljusglödens styrka",
    "Snabbstart",
    "Flytta längst upp",
    "Året i korthet",
    "Mjuka animationer",
    "Blått norrsken",
    "Djup midnattsblå",
    "Ljust glas"
  ],
  "nb": [
    "Designstudio",
    "Glødestyrke",
    "Hurtigstart",
    "Flytt til første plass",
    "Året som gikk",
    "Myke animasjoner",
    "Blått nordlys",
    "Dyp midnattsblå",
    "Lyst glass"
  ],
  "fi": [
    "Ulkoasustudio",
    "Hohteen voimakkuus",
    "Pikakäynnistys",
    "Siirrä ensimmäiseksi",
    "Vuosikatsaus",
    "Pehmeät animaatiot",
    "Siniset revontulet",
    "Syvä yönsininen",
    "Vaalea lasi"
  ],
  "tr": [
    "Tasarım stüdyosu",
    "Parıltı yoğunluğu",
    "Hızlı erişim",
    "İlk sıraya taşı",
    "Yılın özeti",
    "Yumuşak animasyonlar",
    "Mavi kuzey ışıkları",
    "Koyu gece mavisi",
    "Açık renkli cam"
  ],
  "uk": [
    "Студія оформлення",
    "Інтенсивність сяйва",
    "Швидкий запуск",
    "Перемістити на перше місце",
    "Підсумки року",
    "Плавна анімація",
    "Блакитне полярне сяйво",
    "Глибокий нічний синій",
    "Світле скло"
  ],
  "el": [
    "Στούντιο σχεδίασης",
    "Ένταση λάμψης",
    "Γρήγορη εκκίνηση",
    "Μετακίνηση στην πρώτη θέση",
    "Ανασκόπηση της χρονιάς",
    "Απαλές κινήσεις",
    "Γαλάζιο βόρειο σέλας",
    "Βαθύ μπλε της νύχτας",
    "Φωτεινό γυαλί"
  ],
  "ja": [
    "デザインスタジオ",
    "光の強さ",
    "クイック起動",
    "先頭に移動",
    "一年の振り返り",
    "滑らかなアニメーション",
    "青いオーロラ",
    "深い夜空の青",
    "明るいガラス"
  ],
  "ko": [
    "디자인 스튜디오",
    "빛의 강도",
    "빠른 실행",
    "맨 앞으로 이동",
    "한 해 돌아보기",
    "부드러운 애니메이션",
    "푸른 오로라",
    "짙은 밤하늘색",
    "밝은 유리"
  ],
  "ar": [
    "استوديو التصميم",
    "شدة التوهج",
    "الوصول السريع",
    "نقل إلى البداية",
    "حصاد العام",
    "حركات هادئة",
    "الشفق القطبي الأزرق",
    "أزرق ليلي عميق",
    "زجاج فاتح"
  ],
  "he": [
    "סטודיו לעיצוב",
    "עוצמת הזוהר",
    "הפעלה מהירה",
    "העברה למקום הראשון",
    "סיכום השנה",
    "הנפשות עדינות",
    "זוהר צפוני כחול",
    "כחול לילה עמוק",
    "זכוכית בהירה"
  ]
};
  let prefs = {};
  const persist = changes => {
    Object.assign(prefs,changes);
    document.dispatchEvent(new CustomEvent("RosavioPolar",{detail:changes}));
  };
  const make = (parent, tag, text = "") => {
    const node = document.createElement(tag);
    node.textContent = text;
    parent.append(node);
    return node;
  };
  function studio(lang) {
    if (Date.now() < new Date(2027,0,2).getTime() && !prefs.welcomed && !document.hidden) {
      root.classList.add("rv-first-light");
      persist({welcomed:true});
    }
    if (document.getElementById("rv-studio")) return;
    const [title, glow, quick, first, recap, motion, ...themes] = studioLabels[lang] || studioLabels.en;
    const [, past, plan, news, status] = words[lang] || words.en;
    const panel = document.createElement("section");
    panel.id = "rv-studio";
    host.prepend(panel);
    const shortcuts = make(panel, "nav");
    shortcuts.setAttribute("aria-label", quick);
    const settings = make(panel,"details");
    make(settings,"summary", title);
    const row = make(settings,"div");
    const theme = make(make(row,"label",title),"select");
    themes.forEach((text,i) => { make(theme,"option",text).value = String(i); });
    theme.selectedIndex = [0,1,2].includes(prefs.theme) ? prefs.theme : 0;
    const intensity = make(make(row,"label",glow),"input");
    intensity.type = "range";
    intensity.value = Number.isFinite(prefs.glow) ? prefs.glow : 55;
    const animate = make(make(row,"label",motion),"input");
    animate.type = "checkbox";
    animate.checked = prefs.motion !== false;
    function apply() {
      root.dataset.polar = String(theme.selectedIndex);
      root.dataset.still = String(!animate.checked);
      root.style.setProperty("--polar-glow",String(intensity.valueAsNumber/100));
    }
    apply();
    row.addEventListener("input",apply);
    row.addEventListener("change",()=>{
      apply();
      persist({theme:theme.selectedIndex,glow:intensity.valueAsNumber,motion:animate.checked});
    });
    const actions = [[news,"about:rosavio-updates"],[status,"about:rosavio-status"]];
    const notes = document.querySelector('a[href="about:rosavio-notes"]');
    if (notes) actions.push([notes.textContent,"about:rosavio-notes"]);
    const order = make(make(settings,"label",quick+" · "+first),"select");
    actions.forEach(([text],i)=>{make(order,"option",text).value=String(i);});
    order.selectedIndex = actions[prefs.first] && Number.isInteger(prefs.first) ? prefs.first : 0;
    function arrange() {
      const list = actions.slice();
      list.unshift(...list.splice(order.selectedIndex,1));
      shortcuts.replaceChildren();
      for (const [label,url] of list) make(shortcuts,"a",label).href = url;
    }
    arrange();
    order.onchange = () => {persist({first:order.selectedIndex}); arrange();};
    const history = make(panel,"details");
    make(history,"summary",recap+" · 2026 → 2027");
    make(history,"p",past);
    make(history,"p",plan);
  }
  function refresh() {
    clearTimeout(timer);
    const now = Date.now();
    const current = root.lang.split("-")[0];
    if (now < start || now >= end || current !== key) {
      card?.remove();
      card = null;
    }
    if (now < start) {
      document.getElementById("rv-studio")?.remove();
      delete root.dataset.polar;
      delete root.dataset.still;
      root.classList.remove("rv-first-light");
    } else studio(current);
    if (now >= new Date(2027,0,2).getTime()) root.classList.remove("rv-first-light");
    if (now >= end) return;
    if (now >= start && !card) {
      key = current;
      const [title] = words[key] || words.en;
      card = document.createElement("div");
      card.id = "rv-2027";
      card.className = "ny-blue";
      card.setAttribute("role","status");
      const note = document.createElement("div");
      note.className = "ny-note";
      const heading = document.createElement("strong");
      heading.textContent = title;
      const thanks = document.createElement("span");
      thanks.textContent = (words[key] || words.en)[5];
      note.append(heading, thanks);
      card.append(note);
      host.prepend(card);
    }
    const wait = (now < start ? start : end) - now;
    timer = setTimeout(refresh, Math.min(wait, 86400000));
  }
  document.addEventListener("RosavioPolarReady",event=>{
    prefs = event.detail || {};
    host.dataset.polarReady = event.detail ? "ready" : "session";
    refresh();
    window.addEventListener("pageshow",refresh);
    document.addEventListener("visibilitychange",refresh);
  },{once:true});
  document.dispatchEvent(new CustomEvent("RosavioPolar"));
})();
