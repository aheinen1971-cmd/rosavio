;(() => {
  const words = {"de": ["Frohes neues Jahr 2027!", "2026 kam die blaue Beta zur roten Rose. PDF Digital bekam einen eigenen KI-Assistenten.", "2027 wollen wir den Browserstart beschleunigen und die lokale KI weiter verbessern.", "Was ist neu?", "Status", "Danke, dass du Rosavio Beta nutzt. Ich wünsche dir für 2027 Gesundheit, Glück und viel Zeit für die Menschen, die dir am Herzen liegen."], "en": ["Happy New Year 2027!", "In 2026, the blue Beta joined the red rose. PDF Digital gained its own AI assistant.", "In 2027 we aim to speed up browser startup and improve local AI.", "What’s new?", "Status", "Thank you for using Rosavio Beta. I wish you good health, happiness and plenty of time with the people you love in 2027."], "fr": ["Bonne année 2027 !", "En 2026, la bêta bleue a rejoint la rose rouge. PDF Digital a reçu son propre assistant IA.", "En 2027, nous voulons accélérer le démarrage du navigateur et améliorer l’IA locale.", "Nouveautés", "État", "Merci d’utiliser Rosavio Beta. Pour 2027, je vous souhaite une bonne santé, du bonheur et beaucoup de temps avec vos proches."], "es": ["¡Feliz 2027!", "En 2026, la Beta azul se unió a la rosa roja. PDF Digital incorporó su propio asistente de IA.", "En 2027 queremos acelerar el inicio del navegador y mejorar la IA local.", "Novedades", "Estado", "Gracias por usar Rosavio Beta. Te deseo salud, felicidad y mucho tiempo con tus seres queridos en 2027."], "nl": ["Gelukkig nieuwjaar 2027!", "In 2026 kwam de blauwe bèta naast de rode roos. PDF Digital kreeg een eigen AI-assistent.", "In 2027 willen we de browser sneller laten starten en lokale AI verbeteren.", "Wat is er nieuw?", "Status", "Bedankt dat je Rosavio Beta gebruikt. Ik wens je in 2027 een goede gezondheid, veel geluk en volop tijd voor je dierbaren."], "it": ["Buon 2027!", "Nel 2026 la Beta blu ha affiancato la rosa rossa. PDF Digital ha introdotto il proprio assistente IA.", "Nel 2027 vogliamo velocizzare l’avvio del browser e migliorare l’IA locale.", "Novità", "Stato", "Grazie per aver scelto Rosavio Beta. Per il 2027 ti auguro salute, felicità e tanto tempo con le persone che ami."], "pt": ["Feliz 2027!", "Em 2026, a Beta azul juntou-se à rosa vermelha. O PDF Digital ganhou o seu próprio assistente de IA.", "Em 2027 queremos acelerar o arranque do navegador e melhorar a IA local.", "Novidades", "Estado", "Obrigado por usar o Rosavio Beta. Desejo-lhe saúde, felicidade e muito tempo com quem mais ama em 2027."], "pl": ["Szczęśliwego roku 2027!", "W 2026 roku do czerwonej róży dołączyła niebieska Beta. PDF Digital zyskał własnego asystenta AI.", "W 2027 roku chcemy przyspieszyć uruchamianie przeglądarki i ulepszyć lokalną AI.", "Co nowego?", "Stan", "Dziękuję za korzystanie z programu Rosavio Beta. Życzę Ci zdrowia, szczęścia i wielu chwil z bliskimi w 2027 roku."], "cs": ["Šťastný nový rok 2027!", "V roce 2026 se k červené růži přidala modrá Beta. PDF Digital získal vlastního asistenta AI.", "V roce 2027 chceme zrychlit spouštění prohlížeče a vylepšit místní AI.", "Co je nového?", "Stav", "Děkuji, že používáte Rosavio Beta. Do roku 2027 vám přeji zdraví, štěstí a spoustu času s vašimi blízkými."], "da": ["Godt nytår 2027!", "I 2026 fik den røde rose selskab af den blå Beta. PDF Digital fik sin egen AI-assistent.", "I 2027 vil vi gøre browserens opstart hurtigere og forbedre den lokale AI.", "Nyheder", "Status", "Tak, fordi du bruger Rosavio Beta. Jeg ønsker dig et godt helbred, glæde og masser af tid med dine kære i 2027."], "sv": ["Gott nytt år 2027!", "Under 2026 fick den röda rosen sällskap av den blå betan. PDF Digital fick en egen AI-assistent.", "Under 2027 vill vi snabba upp webbläsarens start och förbättra lokal AI.", "Nyheter", "Status", "Tack för att du använder Rosavio Beta. Jag önskar dig god hälsa, lycka och mycket tid med dina nära och kära under 2027."], "nb": ["Godt nytt år 2027!", "I 2026 fikk den røde rosen selskap av den blå betaen. PDF Digital fikk sin egen KI-assistent.", "I 2027 vil vi få nettleseren til å starte raskere og forbedre lokal KI.", "Hva er nytt?", "Status", "Takk for at du bruker Rosavio Beta. Jeg ønsker deg god helse, glede og god tid med dem du er glad i i 2027."], "fi": ["Hyvää uutta vuotta 2027!", "Vuonna 2026 punaisen ruusun rinnalle tuli sininen Beta. PDF Digital sai oman tekoälyavustajan.", "Vuonna 2027 haluamme nopeuttaa selaimen käynnistymistä ja parantaa paikallista tekoälyä.", "Uutta", "Tila", "Kiitos, että käytät Rosavio Beta-sovellusta. Toivotan sinulle vuodelle 2027 terveyttä, onnea ja paljon aikaa läheistesi kanssa."], "tr": ["Mutlu yıllar 2027!", "2026’da kırmızı güle mavi Beta katıldı. PDF Digital kendi yapay zekâ asistanına kavuştu.", "2027’de tarayıcının açılışını hızlandırmayı ve yerel yapay zekâyı geliştirmeyi hedefliyoruz.", "Yenilikler", "Durum", "Rosavio Beta kullandığın için teşekkürler. 2027’de sana sağlık, mutluluk ve sevdiklerinle geçireceğin bolca zaman diliyorum."], "uk": ["З Новим 2027 роком!", "У 2026 році до червоної троянди приєдналася синя бета-версія. PDF Digital отримав власного ШІ-помічника.", "У 2027 році ми хочемо прискорити запуск браузера та вдосконалити локальний ШІ.", "Що нового?", "Стан", "Дякую, що користуєтеся Rosavio Beta. Бажаю вам у 2027 році здоров’я, щастя й багато часу з близькими."], "el": ["Καλή χρονιά 2027!", "Το 2026 η μπλε Beta προστέθηκε δίπλα στο κόκκινο τριαντάφυλλο. Το PDF Digital απέκτησε δικό του βοηθό ΤΝ.", "Το 2027 θέλουμε να επιταχύνουμε την εκκίνηση του προγράμματος περιήγησης και να βελτιώσουμε την τοπική ΤΝ.", "Τι νέο υπάρχει;", "Κατάσταση", "Ευχαριστώ που χρησιμοποιείτε το Rosavio Beta. Σας εύχομαι υγεία, ευτυχία και άφθονο χρόνο με τους αγαπημένους σας το 2027."], "ja": ["2027年、明けましておめでとうございます！", "2026年は赤いバラに青いベータ版が加わり、PDF Digital に専用の AI アシスタントが登場しました。", "2027年はブラウザーの起動を高速化し、ローカル AI の改善を目指します。", "新機能", "状態", "Rosavio Beta をお使いいただきありがとうございます。2027年が健やかで幸せな一年となり、大切な人とたくさんの時間を過ごせますように。"], "ko": ["2027년 새해 복 많이 받으세요!", "2026년에는 빨간 장미에 파란 베타가 더해졌고 PDF Digital에 전용 AI 도우미가 생겼습니다.", "2027년에는 브라우저 시작 속도를 높이고 로컬 AI를 개선할 계획입니다.", "새로운 기능", "상태", "Rosavio Beta를 이용해 주셔서 감사합니다. 2027년에도 건강하고 행복하시며 소중한 분들과 많은 시간을 보내시길 바랍니다."], "ar": ["عام 2027 سعيد!", "في عام 2026 انضمت النسخة التجريبية الزرقاء إلى الوردة الحمراء، وحصل PDF Digital على مساعد ذكاء اصطناعي خاص به.", "في عام 2027 نهدف إلى تسريع بدء المتصفح وتحسين الذكاء الاصطناعي المحلي.", "ما الجديد؟", "الحالة", "شكرًا لاستخدامك ⁨Rosavio Beta⁩. أتمنى لك في عام 2027 الصحة والسعادة والكثير من الوقت مع من تحب."], "he": ["שנת 2027 טובה!", "בשנת 2026 הצטרפה גרסת הבטא הכחולה לוורד האדום, וליישום PDF Digital נוסף עוזר בינה מלאכותית משלו.", "בשנת 2027 נשאף להאיץ את הפעלת הדפדפן ולשפר את הבינה המלאכותית המקומית.", "מה חדש?", "מצב", "תודה על השימוש ב־⁨Rosavio Beta⁩. אני מאחל לך בריאות, אושר והרבה זמן עם האנשים היקרים לך בשנת 2027."]};
  const home = false;
  const blue = true;
  const root = document.documentElement;
  const host = document.querySelector("#intro");
  if (!host || host.hidden || document.getElementById("rv-2027")) return;
  const start = new Date(2027,0,1).getTime(), end = new Date(2027,0,8).getTime();
  let timer, card, key;
  function refresh() {
    clearTimeout(timer);
    const now = Date.now();
    const current = root.lang.split("-")[0];
    if (now < start || now >= end || current !== key) {
      card?.remove();
      card = null;
    }
    if (now >= end) return;
    if (now >= start && !card) {
      key = current;
      const [title, past, plan, news, status] = words[key] || words.en;
      card = document.createElement("div");
      card.id = "rv-2027";
      card.className = blue ? "ny-blue" : "ny-rose";
      const add = (tag,text) => {
        const node = document.createElement(tag);
        node.textContent = text;
        card.append(node);
        return node;
      };
      const note = document.createElement("div");
      note.className = "ny-note";
      const heading = document.createElement("strong");
      heading.textContent = title;
      const thanks = document.createElement("span");
      thanks.textContent = (words[key] || words.en)[5];
      note.append(heading, thanks);
      card.append(note);
      if (home) {
        add("a",news).href = "about:rosavio-updates";
        add("a",status).href = "about:rosavio-status";
        host.prepend(card);
      } else {
        const more = add("details","");
        const label = document.createElement("summary");
        label.textContent = "2026 → 2027";
        more.append(label);
        for (const text of [past,plan]) {
          const line = document.createElement("p");
          line.textContent = text;
          more.append(line);
        }
        host.after(card);
      }
    }
    const wait = (now < start ? start : end) - now;
    if (wait <= 2147483647) timer = setTimeout(refresh,wait);
  }
  refresh();
  if (Date.now() < end) {
    window.addEventListener("pageshow",refresh);
    document.addEventListener("visibilitychange",refresh);
    if (!home && blue) new MutationObserver(refresh).observe(root,{attributes:true,attributeFilter:["lang"]});
  }
})();
