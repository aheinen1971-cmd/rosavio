// SPDX-License-Identifier: MPL-2.0
// Chrome only. Locale rows: timeline, save, group, performance, editor, reset,
// forget, saved paths, no results, open, current window, move up, error.
(() => {
  const labels = {
    de:"Rosenpfad-Zeitreise|Tabs sichern|Tabs gruppieren|Leistungsübersicht|Menü anpassen|Zurücksetzen|Entfernen|Rosenpfad-Sicherungen|Keine passenden Tabs|Öffnen|Dieses Fenster|Nach oben|Aktion nicht verfügbar",
    en:"Rosenpfad timeline|Save tabs|Group tabs|Performance overview|Edit menu|Reset|Remove|Rosenpfad backups|No matching tabs|Open|This window|Move up|Action unavailable",
    fr:"Historique Rosenpfad|Enregistrer les onglets|Grouper les onglets|Performances|Personnaliser le menu|Réinitialiser|Supprimer|Sauvegardes Rosenpfad|Aucun onglet correspondant|Ouvrir|Cette fenêtre|Monter|Action indisponible",
    es:"Cronología de Rosenpfad|Guardar pestañas|Agrupar pestañas|Rendimiento|Personalizar menú|Restablecer|Eliminar|Copias de Rosenpfad|Sin pestañas coincidentes|Abrir|Esta ventana|Subir|Acción no disponible",
    nl:"Rosenpfad-tijdlijn|Tabbladen opslaan|Tabbladen groeperen|Prestatieoverzicht|Menu aanpassen|Herstellen|Verwijderen|Rosenpfad-reservekopieën|Geen passende tabbladen|Openen|Dit venster|Omhoog|Actie niet beschikbaar",
    it:"Cronologia Rosenpfad|Salva schede|Raggruppa schede|Prestazioni|Personalizza menu|Ripristina|Rimuovi|Backup Rosenpfad|Nessuna scheda corrispondente|Apri|Questa finestra|Sposta su|Azione non disponibile",
    pt:"Cronologia do Rosenpfad|Guardar separadores|Agrupar separadores|Desempenho|Personalizar menu|Repor|Remover|Cópias de segurança do Rosenpfad|Sem separadores correspondentes|Abrir|Esta janela|Mover para cima|Ação indisponível",
    pl:"Oś czasu Rosenpfad|Zapisz karty|Grupuj karty|Wydajność|Dostosuj menu|Resetuj|Usuń|Kopie zapasowe Rosenpfad|Brak pasujących kart|Otwórz|To okno|Przenieś w górę|Działanie niedostępne",
    cs:"Časová osa Rosenpfad|Uložit panely|Seskupit panely|Přehled výkonu|Upravit nabídku|Obnovit výchozí|Odstranit|Zálohy Rosenpfad|Žádné odpovídající panely|Otevřít|Toto okno|Posunout nahoru|Akce není dostupná",
    da:"Rosenpfad-tidslinje|Gem faneblade|Gruppér faneblade|Ydeevne|Tilpas menu|Nulstil|Fjern|Rosenpfad-sikkerhedskopier|Ingen matchende faneblade|Åbn|Dette vindue|Flyt op|Handlingen er ikke tilgængelig",
    sv:"Tidslinje för Rosenpfad|Spara flikar|Gruppera flikar|Prestanda|Anpassa meny|Återställ|Ta bort|Säkerhetskopior för Rosenpfad|Inga matchande flikar|Öppna|Det här fönstret|Flytta upp|Åtgärden är inte tillgänglig",
    nb:"Rosenpfad-tidslinje|Lagre faner|Grupper faner|Ytelse|Tilpass meny|Tilbakestill|Fjern|Rosenpfad-sikkerhetskopier|Ingen samsvarende faner|Åpne|Dette vinduet|Flytt opp|Handlingen er utilgjengelig",
    fi:"Rosenpfad-aikajana|Tallenna välilehdet|Ryhmittele välilehdet|Suorituskyky|Mukauta valikkoa|Palauta oletukset|Poista|Rosenpfad-varmuuskopiot|Ei sopivia välilehtiä|Avaa|Tämä ikkuna|Siirrä ylös|Toiminto ei ole käytettävissä",
    tr:"Rosenpfad zaman çizelgesi|Sekmeleri kaydet|Sekmeleri grupla|Performans özeti|Menüyü düzenle|Sıfırla|Kaldır|Rosenpfad yedekleri|Eşleşen sekme yok|Aç|Bu pencere|Yukarı taşı|İşlem kullanılamıyor",
    uk:"Часова шкала Rosenpfad|Зберегти вкладки|Групувати вкладки|Продуктивність|Налаштувати меню|Скинути|Видалити|Резервні копії Rosenpfad|Немає відповідних вкладок|Відкрити|Це вікно|Перемістити вгору|Дія недоступна",
    el:"Χρονολόγιο Rosenpfad|Αποθήκευση καρτελών|Ομαδοποίηση καρτελών|Επιδόσεις|Προσαρμογή μενού|Επαναφορά|Αφαίρεση|Αντίγραφα Rosenpfad|Δεν βρέθηκαν καρτέλες|Άνοιγμα|Αυτό το παράθυρο|Μετακίνηση πάνω|Μη διαθέσιμη ενέργεια",
    ja:"Rosenpfad タイムライン|タブを保存|タブをグループ化|パフォーマンス概要|メニューを編集|リセット|削除|Rosenpfad のバックアップ|該当するタブはありません|開く|このウィンドウ|上へ移動|操作できません",
    ko:"Rosenpfad 타임라인|탭 저장|탭 그룹화|성능 개요|메뉴 편집|초기화|삭제|Rosenpfad 백업|일치하는 탭 없음|열기|현재 창|위로 이동|사용할 수 없는 작업",
    ar:"الخط الزمني لـ Rosenpfad|حفظ الألسنة|تجميع الألسنة|نظرة عامة على الأداء|تخصيص القائمة|إعادة الضبط|إزالة|نسخ Rosenpfad الاحتياطية|لا توجد ألسنة مطابقة|فتح|هذه النافذة|نقل لأعلى|الإجراء غير متاح",
    he:"ציר הזמן של Rosenpfad|שמירת לשוניות|קיבוץ לשוניות|סקירת ביצועים|התאמת התפריט|איפוס|הסרה|גיבויי Rosenpfad|אין לשוניות מתאימות|פתיחה|חלון זה|העברה למעלה|הפעולה אינה זמינה"
  };
  const topics = {
    de:"Gemeinsame Titelwörter",en:"Shared title words",fr:"Mots communs aux titres",es:"Palabras comunes en los títulos",
    nl:"Gedeelde titelwoorden",it:"Parole comuni nei titoli",pt:"Palavras comuns nos títulos",pl:"Wspólne słowa w tytułach",
    cs:"Společná slova v názvech",da:"Fælles ord i titler",sv:"Gemensamma ord i rubriker",nb:"Felles ord i titler",
    fi:"Otsikoiden yhteiset sanat",tr:"Başlıklardaki ortak sözcükler",uk:"Спільні слова в заголовках",el:"Κοινές λέξεις τίτλων",
    ja:"タイトル内の共通語",ko:"제목의 공통 단어",ar:"كلمات مشتركة في العناوين",he:"מילים משותפות בכותרות"
  };
  const cleanURL = value => {
    try {
      if (typeof value !== "string" || value.length > 4096) return null;
      const u = new URL(value);
      if (/^https?:$/.test(u.protocol) && !u.username && !u.password) return u;
    } catch {}
    return null;
  };
  function eligible(tabs,includeGroups=false) {
    return tabs.flatMap(tab => {
      if (tab.closing || tab.hidden || tab.pinned || tab.splitView || (!includeGroups && tab.group) ||
          tab.hasAttribute("sharing") || tab.hasAttribute("soundplaying")) return [];
      const url = cleanURL(tab.linkedBrowser?.currentURI?.spec);
      return url ? [{tab,url,container:tab.getAttribute("usercontextid") || "0"}] : [];
    });
  }
  function groups(tabs) {
    const map = new Map();
    for (const row of eligible(tabs)) {
      const key = JSON.stringify([row.container,row.url.hostname]);
      if (!map.has(key)) map.set(key,[]);
      map.get(key).push(row);
    }
    return [...map.values()].filter(rows => rows.length > 1);
  }
  // A local, deterministic suggestion. Never send titles to a service.
  function titleGroups(tabs,locale) {
    const words = new Intl.Segmenter(locale,{granularity:"word"});
    const index = new Map(), seen = new Set(), matches = [];
    for (const row of eligible(tabs)) {
      const title = String(row.tab.label || "").slice(0,160).normalize("NFKC").toLocaleLowerCase(locale);
      const tokens = new Set();
      for (const {segment,isWordLike} of words.segment(title)) {
        if (!isWordLike || segment.length > 32 || !/\p{L}/u.test(segment) ||
            segment.length < (/[\p{Script=Han}\p{Script=Hangul}\p{Script=Katakana}]/u.test(segment) ? 2 : 5)) continue;
        tokens.add(segment);
      }
      for (const token of tokens) {
        const key = JSON.stringify([row.container,token]);
        if (!index.has(key)) index.set(key,{token,rows:[]});
        index.get(key).rows.push(row);
      }
    }
    for (const {token,rows} of [...index.values()].sort((a,b)=>b.rows.length-a.rows.length)) {
      const fresh = rows.filter(r=>!seen.has(r.tab));
      if (new Set(fresh.map(r=>r.url.hostname)).size < 2) continue;
      matches.push({label:token,rows:fresh});
      fresh.forEach(r=>seen.add(r.tab));
    }
    return matches;
  }
  const defaults = [0,2,3,7];
  function layout(raw) {
    try {
      const ids = JSON.parse(raw);
      if (Array.isArray(ids) && ids.length <= defaults.length &&
          new Set(ids).size === ids.length && ids.every(i => defaults.includes(i))) return ids;
    } catch {}
    return [...defaults];
  }
  function readTopics(text,count){
    if(typeof text!=="string"||text.length>4096)throw Error();
    const groups=JSON.parse(text.trim().replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/,""));
    const seen=new Set();
    if(!Array.isArray(groups)||groups.length>10)throw Error();
    return groups.map(({name,ids})=>{
      if(typeof name!=="string"||!name.trim()||name.length>50||/[<>\u0000-\u001f\u202a-\u202e\u2066-\u2069]/u.test(name)||
         !Array.isArray(ids)||ids.length<2)throw Error();
      for(const id of ids){
        if(!Number.isInteger(id)||id<1||id>count||seen.has(id))throw Error();
        seen.add(id);
      }
      return {name:name.trim(),ids:ids.map(i=>i-1)};
    });
  }
  function validate(raw) {
    const items = JSON.parse(raw || "[]");
    if (!Array.isArray(items) || items.length > 10 || !items.every(x =>
        Number.isSafeInteger(x?.at) && x.at > 0 && x.at < 8640000000000000 &&
        Array.isArray(x.urls) && x.urls.length > 0 && x.urls.length <= 20 &&
        x.urls.every(url => cleanURL(url)?.href === url) &&
        (x.groups===undefined || (Array.isArray(x.groups)&&x.groups.length<=20&&
          x.groups.every(g=>typeof g?.name==="string"&&g.name.length<=60&&Array.isArray(g.urls)&&
            g.urls.length>0&&g.urls.length<=20&&g.urls.every(url=>x.urls.includes(url)))&&
          new Set(x.groups.flatMap(g=>g.urls)).size===x.groups.flatMap(g=>g.urls).length)) )) throw Error("Invalid snapshot");
    return items;
  }
  window.addEventListener("load", () => {
    if (PrivateBrowsingUtils.isWindowPrivate(window)) return;
    const locale = Services.locale.appLocaleAsBCP47;
    const t = (labels[locale.split("-")[0]] || labels.en).split("|");
    const pref = "browser.rosavio.beta.menu.v1";
    const key = "rosavio-beta-timeline-v1";
    const store = () => ChromeUtils.importESModule("moz-src:///browser/components/sessionstore/SessionStore.sys.mjs").SessionStore;
    const history = () => validate(store().getCustomWindowValue(window,key));
    const save = rows => {
      const value = JSON.stringify(rows);
      validate(value);
      if (rows.length) store().setCustomWindowValue(window,key,value);
      else store().deleteCustomWindowValue(window,key);
    };
    const read = () => layout(Services.prefs.getStringPref(pref,""));
    const write = ids => Services.prefs.setStringPref(pref,JSON.stringify(ids));
    const open = url => openTrustedLinkIn(url,"tab");
    const translations = ({
  "de": "Mausgesten|Datenschutzleiste|Werkzeugleiste|Schnellstarter|Arbeitsbereiche|Rechte Maustaste ziehen|Zurück|Vorwärts|Neu laden|Tab schließen|Cookies|Bilder|Neue Netzwerkanfragen in diesem Fenster blockieren. Seite neu laden.|Abstand|Name|Sichtbare Tabs speichern|Nur dieses Fenster|Einrichten",
  "en": "Mouse gestures|Privacy bar|Toolbar|Quick launcher|Workspaces|Drag with the right mouse button|Back|Forward|Reload|Close tab|Cookies|Images|Block new network requests in this window. Reload the page.|Spacing|Name|Save visible tabs|This window only|Configure",
  "fr": "Gestes de souris|Barre de confidentialité|Barre d’outils|Lancement rapide|Espaces de travail|Faire glisser avec le bouton droit|Retour|Suivant|Actualiser|Fermer l’onglet|Cookies|Images|Bloquer les nouvelles requêtes réseau dans cette fenêtre. Actualisez la page.|Espacement|Nom|Enregistrer les onglets visibles|Cette fenêtre uniquement|Configurer",
  "es": "Gestos del ratón|Barra de privacidad|Barra de herramientas|Inicio rápido|Espacios de trabajo|Arrastrar con el botón derecho|Atrás|Adelante|Recargar|Cerrar pestaña|Cookies|Imágenes|Bloquear nuevas solicitudes de red en esta ventana. Recarga la página.|Espaciado|Nombre|Guardar pestañas visibles|Solo esta ventana|Configurar",
  "nl": "Muisgebaren|Privacybalk|Werkbalk|Snel starten|Werkruimten|Slepen met de rechtermuisknop|Terug|Vooruit|Herladen|Tabblad sluiten|Cookies|Afbeeldingen|Nieuwe netwerkverzoeken in dit venster blokkeren. Herlaad de pagina.|Afstand|Naam|Zichtbare tabbladen opslaan|Alleen dit venster|Instellen",
  "it": "Gesti del mouse|Barra della privacy|Barra degli strumenti|Avvio rapido|Aree di lavoro|Trascina con il tasto destro|Indietro|Avanti|Ricarica|Chiudi scheda|Cookie|Immagini|Blocca le nuove richieste di rete in questa finestra. Ricarica la pagina.|Spaziatura|Nome|Salva schede visibili|Solo questa finestra|Configura",
  "pt": "Gestos do rato|Barra de privacidade|Barra de ferramentas|Início rápido|Espaços de trabalho|Arrastar com o botão direito|Voltar|Avançar|Recarregar|Fechar separador|Cookies|Imagens|Bloquear novos pedidos de rede nesta janela. Recarregue a página.|Espaçamento|Nome|Guardar separadores visíveis|Apenas esta janela|Configurar",
  "pl": "Gesty myszy|Pasek prywatności|Pasek narzędzi|Szybkie uruchamianie|Obszary robocze|Przeciągnij prawym przyciskiem|Wstecz|Dalej|Odśwież|Zamknij kartę|Ciasteczka|Obrazy|Blokuj nowe żądania sieciowe w tym oknie. Odśwież stronę.|Odstęp|Nazwa|Zapisz widoczne karty|Tylko to okno|Konfiguruj",
  "cs": "Gesta myši|Lišta soukromí|Nástrojová lišta|Rychlé spuštění|Pracovní prostory|Táhnout pravým tlačítkem|Zpět|Vpřed|Obnovit|Zavřít panel|Cookies|Obrázky|Blokovat nové síťové požadavky v tomto okně. Obnovte stránku.|Rozestupy|Název|Uložit viditelné panely|Jen toto okno|Nastavit",
  "da": "Musebevægelser|Privatlivslinje|Værktøjslinje|Hurtigstart|Arbejdsområder|Træk med højre museknap|Tilbage|Frem|Genindlæs|Luk faneblad|Cookies|Billeder|Bloker nye netværksanmodninger i dette vindue. Genindlæs siden.|Afstand|Navn|Gem synlige faneblade|Kun dette vindue|Indstil",
  "sv": "Musgester|Integritetsfält|Verktygsfält|Snabbstart|Arbetsytor|Dra med höger musknapp|Bakåt|Framåt|Ladda om|Stäng flik|Kakor|Bilder|Blockera nya nätverksförfrågningar i det här fönstret. Ladda om sidan.|Avstånd|Namn|Spara synliga flikar|Endast detta fönster|Anpassa",
  "nb": "Musebevegelser|Personvernlinje|Verktøylinje|Hurtigstart|Arbeidsområder|Dra med høyre museknapp|Tilbake|Frem|Last på nytt|Lukk fane|Infokapsler|Bilder|Blokker nye nettverksforespørsler i dette vinduet. Last siden på nytt.|Avstand|Navn|Lagre synlige faner|Bare dette vinduet|Tilpass",
  "fi": "Hiirieleet|Tietosuojapalkki|Työkalupalkki|Pikakäynnistys|Työtilat|Vedä hiiren oikealla painikkeella|Takaisin|Eteenpäin|Lataa uudelleen|Sulje välilehti|Evästeet|Kuvat|Estä uudet verkkopyynnöt tässä ikkunassa. Lataa sivu uudelleen.|Väli|Nimi|Tallenna näkyvät välilehdet|Vain tämä ikkuna|Mukauta",
  "tr": "Fare hareketleri|Gizlilik çubuğu|Araç çubuğu|Hızlı başlatma|Çalışma alanları|Sağ fare düğmesiyle sürükle|Geri|İleri|Yenile|Sekmeyi kapat|Çerezler|Görseller|Bu penceredeki yeni ağ isteklerini engelle. Sayfayı yenile.|Aralık|Ad|Görünür sekmeleri kaydet|Yalnız bu pencere|Ayarla",
  "uk": "Жести миші|Панель приватності|Панель інструментів|Швидкий запуск|Робочі простори|Перетягніть правою кнопкою|Назад|Уперед|Оновити|Закрити вкладку|Куки|Зображення|Блокувати нові мережеві запити в цьому вікні. Оновіть сторінку.|Відступ|Назва|Зберегти видимі вкладки|Лише це вікно|Налаштувати",
  "el": "Χειρονομίες ποντικιού|Γραμμή απορρήτου|Γραμμή εργαλείων|Γρήγορη εκκίνηση|Χώροι εργασίας|Σύρετε με το δεξί κουμπί|Πίσω|Εμπρός|Ανανέωση|Κλείσιμο καρτέλας|Cookies|Εικόνες|Αποκλεισμός νέων αιτημάτων δικτύου σε αυτό το παράθυρο. Ανανεώστε τη σελίδα.|Διάστημα|Όνομα|Αποθήκευση ορατών καρτελών|Μόνο αυτό το παράθυρο|Ρύθμιση",
  "ja": "マウスジェスチャー|プライバシーバー|ツールバー|クイック起動|ワークスペース|右ボタンでドラッグ|戻る|進む|再読み込み|タブを閉じる|Cookie|画像|このウィンドウで新しい通信をブロックします。再読み込みしてください。|間隔|名前|表示中のタブを保存|このウィンドウのみ|設定",
  "ko": "마우스 제스처|개인정보 보호 도구 모음|도구 모음|빠른 실행|작업 공간|오른쪽 버튼으로 드래그|뒤로|앞으로|새로 고침|탭 닫기|쿠키|이미지|이 창에서 새 네트워크 요청을 차단합니다. 페이지를 새로 고치세요.|간격|이름|표시된 탭 저장|이 창만|설정",
  "ar": "إيماءات الفأرة|شريط الخصوصية|شريط الأدوات|التشغيل السريع|مساحات العمل|اسحب بزر الفأرة الأيمن|رجوع|تقدم|إعادة التحميل|إغلاق اللسان|ملفات تعريف الارتباط|الصور|حظر طلبات الشبكة الجديدة في هذه النافذة. أعد تحميل الصفحة.|التباعد|الاسم|حفظ الألسنة الظاهرة|هذه النافذة فقط|إعداد",
  "he": "מחוות עכבר|סרגל פרטיות|סרגל כלים|הפעלה מהירה|סביבות עבודה|גרירה בלחצן הימני|אחורה|קדימה|טעינה מחדש|סגירת לשונית|עוגיות|תמונות|חסימת בקשות רשת חדשות בחלון הזה. יש לרענן את הדף.|מרווח|שם|שמירת לשוניות גלויות|רק בחלון זה|הגדרה"
});
    const extraWords=null /*EXTRA27*/;
    const extra=window.rvBetaLabels=extraWords?.[locale]||extraWords?.["en-US"];
    const careWords = null /*CARE27*/;
    const care = careWords[locale] || careWords["en-US"];
    // Failed transfers require a deliberate click. Leave validators and ranges to Downloads.
    const interrupted = d => Boolean(d.stopped && !d.succeeded && !d.canceled &&
      d.hasPartialData && d.tryToKeepPartialData && d.error?.becauseSourceFailed &&
      !d.error.becauseBlocked && !d.error.becauseTargetFailed && !d.hasBlockedData &&
      !d.source?.isPrivate && /^https?:\/\//i.test(d.source?.url || ""));
    const restart = new WeakSet();
    async function resumeInterrupted(d, row) {
      if (!interrupted(d) || restart.has(d)) return;
      restart.add(d);
      try {
        const {Downloads} = ChromeUtils.importESModule("resource://gre/modules/Downloads.sys.mjs");
        const list = await Downloads.getList(Downloads.PUBLIC);
        if ((await list.getAll()).includes(d) && interrupted(d) && row.isConnected)
          await d.start();
      } finally { restart.delete(d); }
    }
    // Only resume downloads deliberately queued in this window. Never restart errors.
    const pendingDownloads=[];
    let queueBusy=false;
    const resumable=d=>d.stopped&&d.canceled&&d.hasPartialData&&!d.error&&!d.succeeded;
    async function pump(){
      if(queueBusy||!pendingDownloads.length||window.closed)return;
      queueBusy=true;
      try{
        const {Downloads}=ChromeUtils.importESModule("resource://gre/modules/Downloads.sys.mjs");
        const all=await (await Downloads.getList(Downloads.PUBLIC)).getAll();
        if(window.closed||all.some(d=>!d.stopped))return;
        while(pendingDownloads.length){
          const d=pendingDownloads.shift();
          if(all.includes(d)&&resumable(d)){d.start().catch(()=>{});break}
        }
      }finally{queueBusy=false}
    }
    let queueTimer;
    function prioritize(d){
      if(!resumable(d))return;
      const i=pendingDownloads.indexOf(d);
      if(i>=0)pendingDownloads.splice(i,1);
      else pendingDownloads.unshift(d);
      if(!queueTimer)queueTimer=setInterval(()=>{
        if(!pendingDownloads.length){clearInterval(queueTimer);queueTimer=null;return}
        pump().catch(Cu.reportError);
      },1000);
    }
    window.addEventListener("unload",()=>{clearInterval(queueTimer);pendingDownloads.length=0},{once:true});
    const center=(null /*CENTER*/)?.[locale];
    const tools = (translations[locale.split("-")[0]] || translations.en).split("|");
    const scope = ({"de":"Nur nachgeladene Inhalte. Cookies werden dabei nicht mitgesendet.","en":"Only subresources. Cookies are omitted from those requests.","fr":"Uniquement les sous-ressources. Les cookies ne sont pas envoyés avec ces requêtes.","es":"Solo recursos secundarios. Estas solicitudes no envían cookies.","nl":"Alleen subbronnen. Deze verzoeken versturen geen cookies.","it":"Solo risorse secondarie. Queste richieste non inviano cookie.","pt":"Apenas recursos secundários. Estes pedidos não enviam cookies.","pl":"Tylko zasoby podrzędne. Te żądania nie wysyłają ciasteczek.","cs":"Jen dílčí zdroje. S požadavky se neodesílají cookies.","da":"Kun underressourcer. Disse anmodninger sender ikke cookies.","sv":"Endast delresurser. Dessa förfrågningar skickar inga kakor.","nb":"Bare underressurser. Disse forespørslene sender ikke informasjonskapsler.","fi":"Vain aliresurssit. Nämä pyynnöt eivät lähetä evästeitä.","tr":"Yalnız alt kaynaklar. Bu isteklerde çerez gönderilmez.","uk":"Лише підресурси. Ці запити не надсилають куки.","el":"Μόνο επιμέρους πόροι. Αυτά τα αιτήματα δεν στέλνουν cookies.","ja":"サブリソースのみ。これらのリクエストには Cookie を送信しません。","ko":"하위 리소스만 해당합니다. 이 요청에는 쿠키를 보내지 않습니다.","ar":"للموارد الفرعية فقط. لا تُرسل ملفات تعريف الارتباط مع هذه الطلبات.","he":"רק משאבי משנה. בקשות אלה אינן שולחות עוגיות."} )[locale.split("-")[0]];
    const config="browser.rosavio.beta.desk.";
    const filters=new Map();
    function siteKey(browser){
      const site=cleanURL(browser?.currentURI?.spec);
      return site && JSON.stringify([browser.browsingContext.originAttributes.userContextId,site.origin]);
    }
    function filterRequest(subject,topic){
      try {
        const channel=subject.QueryInterface(Ci.nsIHttpChannel);
        const info=channel.loadInfo, top=info.browsingContext?.top;
        if(!top || top.topChromeWindow!==window)return;
        const rules=filters.get(siteKey(top.embedderElement));
        if(!rules)return;
        const kind=info.externalContentPolicyType,cp=Ci.nsIContentPolicy;
        if(kind===cp.TYPE_DOCUMENT)return;
        if(topic==="http-on-opening-request"){
          if((rules.has(1)&&[cp.TYPE_IMAGE,cp.TYPE_IMAGESET].includes(kind))||
             (rules.has(2)&&kind===cp.TYPE_SCRIPT))channel.cancel(Cr.NS_BINDING_ABORTED);
        }else if(rules.has(0))channel.setRequestHeader("Cookie","",false);
      }catch(error){Cu.reportError(error);}
    }
    let watching=false;
    function observe(on){
      if(on===watching)return;
      for(const name of ["http-on-opening-request","http-on-modify-request"])
        Services.obs[on?"addObserver":"removeObserver"](filterRequest,name);
      watching=on;
    }
    let origin=null,suppress=0;
    function gesture(e){
      if(!e.isTrusted)return;
      if(e.type==="contextmenu"){
        if(suppress>Date.now()&&e.target===gBrowser.selectedBrowser&&e.button===2){
          e.preventDefault();e.stopPropagation();suppress=0;
        }
        return;
      }
      const b=gBrowser.selectedBrowser, prior=origin;
      origin=null;
      if(e.type==="mousedown")suppress=0;
      if(e.button!==2||e.target!==b||e.altKey||e.shiftKey||e.ctrlKey||e.metaKey||
         !Services.prefs.getBoolPref(config+"mouse",false)||!cleanURL(b.currentURI.spec))return;
      const global=b.browsingContext.currentWindowGlobal;
      if(e.type==="mousedown"){
        origin={b,global,x:e.screenX,y:e.screenY,time:e.timeStamp};
        return;
      }
      if(!prior||prior.b!==b||prior.global!==global||e.timeStamp-prior.time>2500)return;
      const dx=e.screenX-prior.x,dy=e.screenY-prior.y;
      if(Math.max(Math.abs(dx),Math.abs(dy))<80||Math.max(Math.abs(dx),Math.abs(dy))<2*Math.min(Math.abs(dx),Math.abs(dy)))return;
      suppress=Date.now()+450;
      const menu=document.getElementById("contentAreaContextMenu");
      if(menu && menu.state!=="closed")menu.hidePopup();
      if(Math.abs(dx)>Math.abs(dy)){
        if(dx<0&&b.canGoBack)b.goBack();
        if(dx>0&&b.canGoForward)b.goForward();
      }else if(dy<0)BrowserCommands.reload();
      else if(!gBrowser.selectedTab.pinned && gBrowser.tabs.length>1 &&
        !gBrowser.selectedTab.multiselected && !gBrowser.selectedTab.hasAttribute("sharing") &&
        Services.prompt.confirm(window,tools[0],tools[9]+"?"))gBrowser.removeTab(gBrowser.selectedTab);
    }
    const resetDrag=()=>{origin=null;suppress=0;};
    const mouseEvents=["mousedown","mouseup","contextmenu"];
    for(const ev of mouseEvents)window.addEventListener(ev,gesture,true);
    gBrowser.tabContainer.addEventListener("TabSelect",resetDrag);
    window.addEventListener("blur",resetDrag);
    const strip=document.createXULElement("hbox");
    strip.id="rosavio-desk-strip";
    strip.style.cssText="overflow-x:auto;min-width:0;background:var(--toolbar-bgcolor);color:var(--toolbar-color)";
    document.getElementById("navigator-toolbox").append(strip);
    const ids=[0,1,3,4],icons=["↔","◈","","⚡","▤"];
    function order(){
      return [...new Set(Services.prefs.getStringPref(config+"buttons","").split(",")
        .filter(x=>/^[0134]$/.test(x)).map(Number))];
    }
    function refreshStrip(){
      strip.replaceChildren();
      const buttons=order();
      strip.hidden=!buttons.length;
      strip.style.gap=Math.min(24,Math.max(0,Services.prefs.getIntPref(config+"gap",6)))+"px";
      for(const index of [...buttons,2]){
        const b=document.createXULElement("toolbarbutton");
        b.className="toolbarbutton-1";
        b.setAttribute("label",index===2?"⚙":icons[index]+(Services.prefs.getBoolPref(config+"icons",false)?"":" "+tools[index]));
        b.setAttribute("tooltiptext",tools[index]);b.setAttribute("aria-label",tools[index]);
        b.addEventListener("command",e=>{if(e.isTrusted)show(index);});
        strip.append(b);
      }
    }
    Services.prefs.addObserver(config,refreshStrip);
    window.addEventListener("unload",()=>{
      observe(false);Services.prefs.removeObserver(config,refreshStrip);
      gBrowser.tabContainer.removeEventListener("TabSelect",resetDrag);
      for(const ev of mouseEvents)window.removeEventListener(ev,gesture,true);
      window.removeEventListener("blur",resetDrag);
    },{once:true});
    refreshStrip();
    const show = (startPage=-1) => {
      const dialog = document.createElementNS("http://www.w3.org/1999/xhtml","dialog");
      dialog.id = "rosavio-beta-library";
      dialog.lang = locale;
      dialog.dir = /^(ar|he)(-|$)/.test(locale) ? "rtl" : "ltr";
      dialog.setAttribute("aria-label","Rosavio Beta");
      const add = (tag,parent,text) => {
        const node = document.createElementNS(dialog.namespaceURI,tag);
        if (text !== undefined) node.textContent = text;
        parent.append(node);
        return node;
      };
      const header = add("header",dialog);
      add("strong",header,"Rosavio Beta");
      const body = add("div",dialog);
      const status = add("p",dialog);
      status.setAttribute("role","status");
      const commandsByButton=new WeakMap();
      const button = (parent,title,fn) => {

        const b = add("button",parent,title);
        commandsByButton.set(b,fn);
        b.addEventListener("click", e => {
          if (!e.isTrusted) return;
          status.textContent = "";
          try { fn(); } catch { status.textContent = t[12]; }
        });
        return b;
      };
      const close = () => dialog.close();
      button(header,"×",close).setAttribute("aria-label",document.getElementById("menu_close")?.label || "×");
      const page = id => {
        body.classList.remove("rv-protection");
        body.replaceChildren();
        if (id !== undefined) {
          button(body,"‹ Rosavio Beta",()=>home());
          add("h2",body,t[id]);
        }
      };
      const words = {
    "de": "Schutzübersicht|Website-Hilfe|Blockierte Anfragen|Wenn eine Seite nicht funktioniert, öffne das Schild und schalte den Schutz nur für diese Website aus. Lade sie neu. Schalte den Schutz nach dem Test wieder ein.|Speicher pro Prozess · mehrere Tabs können ihn teilen|Mehrfach gespeichert|Gemeinsam anzeigen",
    "en-US": "Protection overview|Site help|Blocked requests|If a page breaks, open the shield and turn protection off for this site only. Reload it. Turn protection back on after testing.|Memory per process · tabs may share it|Saved more than once|Show together",
    "fr": "Aperçu de la protection|Aide pour ce site|Requêtes bloquées|Si la page ne fonctionne pas, ouvrez le bouclier et désactivez la protection pour ce site uniquement. Rechargez la page. Réactivez la protection après le test.|Mémoire par processus · parfois partagée entre onglets|Enregistré plusieurs fois|Regrouper",
    "es-ES": "Resumen de protección|Ayuda del sitio|Solicitudes bloqueadas|Si falla la página, abre el escudo y desactiva la protección solo para este sitio. Recarga la página. Reactiva la protección después de la prueba.|Memoria por proceso · varias pestañas pueden compartirla|Guardado varias veces|Agrupar",
    "nl": "Beschermingsoverzicht|Hulp bij websites|Geblokkeerde verzoeken|Werkt de pagina niet? Open het schild en schakel de bescherming alleen voor deze site uit. Herlaad de pagina. Schakel de bescherming na de test weer in.|Geheugen per proces · kan door tabbladen worden gedeeld|Meermaals opgeslagen|Samen tonen",
    "it": "Panoramica protezione|Aiuto per il sito|Richieste bloccate|Se la pagina non funziona, apri lo scudo e disattiva la protezione solo per questo sito. Ricarica la pagina. Riattiva la protezione dopo la prova.|Memoria per processo · può essere condivisa tra schede|Salvato più volte|Raggruppa",
    "pt-PT": "Resumo da proteção|Ajuda do site|Pedidos bloqueados|Se a página falhar, abra o escudo e desative a proteção apenas para este site. Recarregue a página. Reative a proteção após o teste.|Memória por processo · pode ser partilhada por vários separadores|Guardado várias vezes|Agrupar",
    "pl": "Przegląd ochrony|Pomoc dla witryny|Zablokowane żądania|Jeśli strona nie działa, otwórz tarczę i wyłącz ochronę tylko dla tej witryny. Odśwież stronę. Po teście włącz ochronę ponownie.|Pamięć procesu · może być współdzielona przez karty|Zapisane wielokrotnie|Grupuj",
    "cs": "Přehled ochrany|Pomoc s webem|Blokované požadavky|Pokud stránka nefunguje, otevřete štít a vypněte ochranu jen pro tento web. Obnovte stránku. Po testu ochranu znovu zapněte.|Paměť procesu · může být sdílená mezi panely|Uloženo vícekrát|Seskupit",
    "da": "Beskyttelsesoversigt|Hjælp til websted|Blokerede anmodninger|Hvis siden ikke virker, skal du åbne skjoldet og slå beskyttelsen fra kun for dette websted. Genindlæs siden. Slå beskyttelsen til igen efter testen.|Hukommelse pr. proces · kan deles af faneblade|Gemt flere gange|Gruppér",
    "sv-SE": "Skyddsöversikt|Hjälp med webbplatsen|Blockerade förfrågningar|Om sidan inte fungerar, öppna skölden och stäng av skyddet enbart för den här webbplatsen. Ladda om sidan. Aktivera skyddet igen efter testet.|Minne per process · kan delas av flikar|Sparad flera gånger|Gruppera",
    "nb-NO": "Beskyttelsesoversikt|Hjelp med nettstedet|Blokkerte forespørsler|Hvis siden ikke virker, åpne skjoldet og slå av beskyttelsen bare for dette nettstedet. Last siden på nytt. Slå på beskyttelsen igjen etter testen.|Minne per prosess · kan deles av faner|Lagret flere ganger|Grupper",
    "fi": "Suojauksen yleiskuva|Sivuston ohje|Estetyt pyynnöt|Jos sivu ei toimi, avaa kilpi ja poista suojaus käytöstä vain tällä sivustolla. Lataa sivu uudelleen. Ota suojaus takaisin käyttöön testin jälkeen.|Muisti prosessia kohden · voi olla usean välilehden yhteinen|Tallennettu useasti|Ryhmittele",
    "tr": "Koruma özeti|Site yardımı|Engellenen istekler|Sayfa çalışmıyorsa kalkanı açın ve korumayı yalnızca bu site için kapatın. Sayfayı yenileyin. Testten sonra korumayı tekrar açın.|İşlem başına bellek · sekmeler paylaşabilir|Birden çok kez kaydedildi|Grupla",
    "uk": "Огляд захисту|Допомога із сайтом|Заблоковані запити|Якщо сторінка не працює, відкрийте щит і вимкніть захист лише для цього сайту. Перезавантажте сторінку. Після перевірки знову ввімкніть захист.|Пам’ять процесу · може бути спільною для вкладок|Збережено кілька разів|Згрупувати",
    "el": "Επισκόπηση προστασίας|Βοήθεια ιστοτόπου|Αποκλεισμένα αιτήματα|Αν η σελίδα δεν λειτουργεί, ανοίξτε την ασπίδα και απενεργοποιήστε την προστασία μόνο για αυτόν τον ιστότοπο. Ανανεώστε τη σελίδα. Ενεργοποιήστε ξανά την προστασία μετά τη δοκιμή.|Μνήμη ανά διεργασία · μπορεί να μοιράζεται σε καρτέλες|Πολλαπλές αποθηκεύσεις|Ομαδοποίηση",
    "ja": "保護の概要|サイトのヘルプ|ブロックしたリクエスト|ページが動作しない場合は盾を開き、このサイトだけ保護をオフにして再読み込みしてください。テスト後は保護をオンに戻してください。|プロセスごとのメモリー（複数のタブで共有する場合があります）|複数回保存したページ|まとめて表示",
    "ko": "보호 개요|사이트 도움말|차단된 요청|페이지가 작동하지 않으면 방패를 열어 이 사이트에서만 보호를 끄고 새로 고침하세요. 테스트 후 보호를 다시 켜세요.|프로세스별 메모리 · 여러 탭이 공유할 수 있음|여러 번 저장됨|모아서 보기",
    "ar": "نظرة عامة على الحماية|مساعدة الموقع|الطلبات المحظورة|إذا تعطلت الصفحة، افتح الدرع وأوقف الحماية لهذا الموقع فقط. أعد تحميل الصفحة ثم أعد تشغيل الحماية بعد الاختبار.|الذاكرة لكل عملية · قد تتشاركها عدة ألسنة|محفوظ عدة مرات|عرض مجمّع",
    "he": "סקירת ההגנה|עזרה לאתר|בקשות שנחסמו|אם הדף לא פועל, יש לפתוח את המגן ולכבות את ההגנה רק לאתר זה. יש לרענן את הדף ולהפעיל שוב את ההגנה אחרי הבדיקה.|זיכרון לכל תהליך · ייתכן שכמה לשוניות חולקות אותו|נשמר מספר פעמים|הצגה בקבוצה"
};
      const m = (words[locale] || words['en-US']).split('|');
      const shieldLabels = {
        "de": "Rosavio-Werbeschutz|Erweiterung aktiv|Erweiterung nicht verfügbar|Schutz für diese Website prüfen|Filterlisten|Kein Zähler verfügbar",
        "en-US": "Rosavio Ad Protection|Extension active|Extension unavailable|Check protection for this site|Filter lists|Count unavailable",
        "fr": "Protection antipub Rosavio|Extension active|Extension indisponible|Vérifier la protection de ce site|Listes de filtres|Compteur indisponible",
        "es-ES": "Protección contra anuncios de Rosavio|Extensión activa|Extensión no disponible|Comprobar la protección de este sitio|Listas de filtros|Contador no disponible",
        "nl": "Rosavio-advertentieblokkering|Extensie actief|Extensie niet beschikbaar|Bescherming voor deze website controleren|Filterlijsten|Teller niet beschikbaar",
        "it": "Blocco pubblicità di Rosavio|Estensione attiva|Estensione non disponibile|Verifica la protezione per questo sito|Elenchi di filtri|Contatore non disponibile",
        "pt-PT": "Proteção contra anúncios do Rosavio|Extensão ativa|Extensão indisponível|Verificar proteção deste site|Listas de filtros|Contador indisponível",
        "pl": "Blokowanie reklam w Rosavio|Rozszerzenie aktywne|Rozszerzenie niedostępne|Sprawdź ochronę tej witryny|Listy filtrów|Licznik niedostępny",
        "cs": "Blokování reklam Rosavio|Rozšíření je aktivní|Rozšíření není dostupné|Zkontrolovat ochranu tohoto webu|Seznamy filtrů|Počítadlo není dostupné",
        "da": "Rosavio-reklameblokering|Udvidelse aktiv|Udvidelse ikke tilgængelig|Kontrollér beskyttelsen af dette websted|Filterlister|Tæller ikke tilgængelig",
        "sv-SE": "Rosavios annonsblockering|Tillägget är aktivt|Tillägget är inte tillgängligt|Kontrollera skyddet för webbplatsen|Filterlistor|Räknare saknas",
        "nb-NO": "Rosavios annonseblokkering|Utvidelsen er aktiv|Utvidelsen er utilgjengelig|Sjekk beskyttelsen for dette nettstedet|Filterlister|Telleren er utilgjengelig",
        "fi": "Rosavion mainosten esto|Laajennus käytössä|Laajennus ei ole käytettävissä|Tarkista tämän sivuston suojaus|Suodatinlistat|Laskuri ei ole käytettävissä",
        "tr": "Rosavio reklam engelleme|Uzantı etkin|Uzantı kullanılamıyor|Bu sitenin korumasını denetle|Filtre listeleri|Sayaç kullanılamıyor",
        "uk": "Блокування реклами в Rosavio|Розширення активне|Розширення недоступне|Перевірити захист цього сайту|Списки фільтрів|Лічильник недоступний",
        "el": "Αποκλεισμός διαφημίσεων Rosavio|Η επέκταση είναι ενεργή|Η επέκταση δεν είναι διαθέσιμη|Έλεγχος προστασίας για αυτόν τον ιστότοπο|Λίστες φίλτρων|Μη διαθέσιμος μετρητής",
        "ja": "Rosavio 広告ブロック|拡張機能は有効です|拡張機能を利用できません|このサイトの保護を確認|フィルターリスト|件数を取得できません",
        "ko": "Rosavio 광고 차단|확장 기능 활성화됨|확장 기능을 사용할 수 없음|이 사이트의 보호 상태 확인|필터 목록|차단 건수를 확인할 수 없음",
        "ar": "حماية Rosavio من الإعلانات|الإضافة نشطة|الإضافة غير متاحة|التحقق من الحماية لهذا الموقع|قوائم التصفية|العدّاد غير متاح",
        "he": "חסימת פרסומות ב־Rosavio|ההרחבה פעילה|ההרחבה אינה זמינה|בדיקת ההגנה באתר זה|רשימות סינון|המונה אינו זמין"
};
      const shield=shieldLabels[locale].split("|");
      function protection(help=false) {
        page();
        button(body,"‹ Rosavio Beta",home);
        body.classList.add("rv-protection");
        add("h2",body,help?m[1]:shield[0]);
        const browser=gBrowser.selectedBrowser;
        const site=cleanURL(browser.currentURI.spec);
        const id="uBlock0@raymondhill.net";
        const policy=WebExtensionPolicy.getByID(id);
        const active=()=>policy?.active && WebExtensionPolicy.getByID(id)===policy &&
          (!PrivateBrowsingUtils.isWindowPrivate(window)||policy.privateBrowsingAllowed);
        if(help)add("p",body,m[3]);
        const engine=add("div",body,"uBlock Origin · "+(active()?shield[1]:shield[2]));
        engine.className="rv-engine";
        const protectionCount=add("p",body,extra[5]+" · —");
        protectionCount.id="rv-block-count";
        try{
          const log=JSON.parse(browser.getContentBlockingLog());
          const blocked=Object.values(log).filter(events=>Array.isArray(events)&&events.some(row=>row[1]===true));
          protectionCount.textContent=extra[5]+" · "+new Intl.NumberFormat(locale).format(blocked.length);
        }catch{}
        if(!active()){
          button(body,"about:addons",()=>{close();open("about:addons");});
          return;
        }
        engine.dataset.active="true";
        if(site){
          add("bdi",body,site.hostname);
          const widget=document.getElementById("ublock0_raymondhill_net-browser-action");
          const count=widget?.getAttribute("badge")||widget?.querySelector("[badge]")?.getAttribute("badge");
          add("div",body,m[2]+" · "+(count||shield[5])).className="rv-block-count";
        }
        const guard=fn=>()=>{
          if(!active()||browser!==gBrowser.selectedBrowser||site?.hostname!==cleanURL(browser.currentURI.spec)?.hostname){
            protection();return;
          }
          fn();
        };
        if(site)button(body,shield[3],guard(()=>{
          const {ExtensionParent}=ChromeUtils.importESModule("resource://gre/modules/ExtensionParent.sys.mjs");
          const action=ExtensionParent.apiManager.global.browserActionFor(policy.extension);
          if(!action){status.textContent=t[12];return}
          close();
          action.triggerAction(window);
        })).className="rv-site-shield";
        if(!help)button(body,m[1],()=>protection(true)).className="rv-site-help";
        button(body,shield[4]+" ↗",guard(()=>{
          const target=policy.getURL("dashboard.html#3p-filters.html");
          close();
          window.openTrustedLinkIn(target,"tab");
        })).className="rv-filter-lists";
      }
      const blueText=window.RosavioPlus?.studioText;
      async function memory(){
        page(3);
        add("p",body,m[4]);
        button(body,"about:processes",()=>{open("about:processes");close();});
        const list=add("div",body);
        const info=await ChromeUtils.requestProcInfo();
        if(!list.isConnected)return;
        const byPid=new Map();
        for(const tab of gBrowser.visibleTabs){
          const pid=tab.linkedBrowser.browsingContext?.currentWindowGlobal?.osPid;
          if(!pid || tab.hasAttribute("pending"))continue;
          if(!byPid.has(pid))byPid.set(pid,[]);
          byPid.get(pid).push(tab);
        }
        for(const proc of [info,...info.children].sort((a,b)=>b.memory-a.memory)){
          if(!byPid.has(proc.pid)||!Number.isFinite(proc.memory))continue;
          const row=add("details",list);
          const names=byPid.get(proc.pid);
          const size=(proc.memory/1048576).toLocaleString(locale,{maximumFractionDigits:1});
          add("summary",row,size+" MiB · "+names.length+" × "+names[0].label).dir="auto";
          const meter=add("progress",row);
          meter.max=Math.max(1,...info.children.filter(p=>byPid.has(p.pid)&&Number.isFinite(p.memory)).map(p=>p.memory));
          meter.value=proc.memory;meter.setAttribute("aria-label",size+" MiB");
          for(const tab of names){
            const entry=add("div",row);add("bdi",entry,tab.label);
            if(blueText&&window.RosavioPlus.canRest(tab)){
              const pause=button(entry,blueText[1],async()=>{
                pause.disabled=true;
                try{if(!await window.RosavioPlus.restTab(tab))throw Error();
                  if(list.isConnected)await memory();
                }catch{pause.disabled=false;status.textContent=t[12]}
              });
            }
          }
        }
        if(!list.children.length)add("p",list,t[8]);
      }
      function shared(rows){
        const groups=new Map();
        for(const row of rows)for(const url of new Set(row.urls)){
          if(!groups.has(url))groups.set(url,[]);
          groups.get(url).push(row.at);
        }
        const duplicates=[...groups].filter(([,dates])=>dates.length>1);
        const section=add("details",body);
        add("summary",section,m[5]+" · "+duplicates.length);
        if(!duplicates.length)add("p",section,t[8]);
        for(const [url,dates] of duplicates){
          const item=add("details",section);
          add("summary",item,dates.length+" × "+url).dir="auto";
          for(const at of dates)add("div",item,new Date(at).toLocaleString(locale));
          button(item,t[9],()=>{
            const tab=gBrowser.visibleTabs.find(x=>!Number(x.getAttribute("usercontextid"))&&x.linkedBrowser.currentURI.spec===url);
            if(tab)gBrowser.selectedTab=tab;
            else openWebLinkIn(url,"tab",{userContextId:0});
            close();
          });
        }
        if(duplicates.length)button(section,m[6],()=>{
          for(const node of section.querySelectorAll("details"))node.open=true;
        });
      }
      function timeline() {
        page(0);
        const rows = history();
        shared(rows);
        add("p",body,t[10]+" · HTTP(S) · 10 × 20");
        const candidates=eligible(gBrowser.visibleTabs,true).filter(r=>r.container==="0");
        const urls=[...new Set(candidates.map(r=>r.url.href))];
        const preview = add("details",body);
        add("summary",preview,t[1]+" · "+urls.length);
        const selected = new Set(urls.slice(0,20));
        for (const url of urls) {
          const label = add("label",add("div",preview));
          const field = add("input",label);
          field.type = "checkbox";
          field.checked = selected.has(url);
          add("bdi",label,url);
          field.onchange = () => {
            if (field.checked) selected.add(url); else selected.delete(url);
            updateCount();
          };
        }
        const storeButton = button(preview,t[1],()=>{
          if (!selected.size || selected.size>20 || rows.length>=10) return;
          const chosen=urls.filter(url=>selected.has(url));
          const groups=[],seen=new Map();
          for(const url of chosen){
            const tab=candidates.find(r=>r.url.href===url).tab;
            if(!tab.group)continue;
            if(!seen.has(tab.group)){
              const group={name:String(tab.group.label||"").slice(0,60),urls:[]};
              groups.push(group);seen.set(tab.group,group);
            }
            seen.get(tab.group).urls.push(url);
          }
          save([{at:Date.now(),urls:chosen,groups},...rows]);
          timeline();
        });
        function updateCount(){
          storeButton.textContent = t[1]+" · "+selected.size+"/20 · "+rows.length+"/10";
          storeButton.disabled = !selected.size || selected.size>20 || rows.length>=10;
        }
        updateCount();
        const registerDay=calendar(rows);
        rows.forEach((row,i)=>{
          const info = add("details",body);
          registerDay(row,info);
          add("summary",info,new Date(row.at).toLocaleString(locale)+" · "+row.urls.length);
          const choices=add('select',info);
          choices.setAttribute('aria-label',t[7]);
          add('option',choices,t[10]).value='-1';
          rows.forEach((v,index)=>{if(index!==i)add('option',choices,new Date(v.at).toLocaleString(locale)).value=String(index)});
          const difference=add('section',info);
          choices.onchange=()=>{
          difference.replaceChildren();
          const source=rows[Number(choices.value)]?.urls||urls;
          const current=new Set(source);
          const missing=row.urls.filter(url=>!current.has(url));
          const newer=source.filter(url=>!row.urls.includes(url));
          add("p",difference,"＋ "+missing.length+" · − "+newer.length);
          for(const url of row.urls)add("div",difference,(current.has(url)?"✓ ":"＋ ")+url).dir="auto";
          for(const url of newer)add("div",difference,"− "+url).dir="auto";
          };
          choices.onchange();
          const selectedUrls = new Set();
          const cards = add("section",info);
          cards.className="rv-restore-cards";
          for (const url of new Set(row.urls)) {
            const label=add("label",add("div",cards));
            const input=add("input",label);
            input.type="checkbox";
            input.disabled=urls.includes(url);
            add("strong",label,new URL(url).hostname);
            add("bdi",label," · "+url);
            input.onchange=()=>{
              if(input.checked)selectedUrls.add(url);else selectedUrls.delete(url);
              restore.disabled=!selectedUrls.size;
            };
          }
          function restoreUrls(entries){
            const current = new Set(gBrowser.visibleTabs.filter(tab=>!Number(tab.getAttribute("usercontextid"))).map(tab=>tab.linkedBrowser.currentURI.spec));
            for (const url of new Set(entries)) if (row.urls.includes(url) && !current.has(url) && cleanURL(url)?.href===url)
              openWebLinkIn(url,"tab",{inBackground:true,userContextId:0});
            close();
          }
          const restore=button(info,care[2],()=>{if(selectedUrls.size)restoreUrls(selectedUrls)});
          restore.disabled=true;
          button(info,t[9],()=>restoreUrls(row.urls));
          if(blueText)button(info,blueText[0],()=>{
            const current=new Set(Array.from(gBrowser.tabs).map(t=>t.linkedBrowser.currentURI.spec));
            const missing=[...new Set(row.urls)].filter(url=>!current.has(url)&&cleanURL(url)?.href===url);
            if(!missing.length){status.textContent=t[8];return}
            const tabs=missing.map(url=>gBrowser.addTab(url,{inBackground:true,userContextId:0,
              triggeringPrincipal:Services.scriptSecurityManager.createNullPrincipal({})}));
            const remaining=new Map(missing.map((url,i)=>[url,tabs[i]]));
            const fallback=new Date(row.at).toLocaleString(locale);
            for(const group of row.groups||[]){
              const items=group.urls.filter(url=>remaining.has(url)).map(url=>{
                const tab=remaining.get(url);remaining.delete(url);return tab;
              });
              if(items.length)gBrowser.addTabGroup(items,{label:group.name||fallback});
            }
            if(remaining.size)gBrowser.addTabGroup([...remaining.values()],{label:fallback});
            close();
          });
          button(info,t[6],()=>{ save(rows.filter((_,index)=>index!==i)); timeline(); });
        });
      }
      function groupPage() {
        page(2);
        const suggest = () => [
          ...groups(gBrowser.visibleTabs).map(rows=>({rows,label:rows[0].url.hostname})),
          ...titleGroups(gBrowser.visibleTabs,locale).map(x=>({...x,topic:true}))
        ];
        const matches = suggest();
        if (!matches.length) add("p",body,t[8]);
        let heading = false;
        for (const {rows,label:host,topic} of matches) {
          if (topic && !heading) {
            add("h3",body,topics[locale.split("-")[0]] || topics.en);
            heading = true;
          }
          const info = add("details",body);

          add("summary",info,host+" · "+rows.length);
          for (const row of rows) add("div",info,row.url.href).dir="auto";
          button(info,t[2]+" · "+host,()=>{
            const fresh = suggest().find(({rows:set,label})=>label===host && set.length===rows.length &&
              set.every((r,i)=>r.tab===rows[i].tab && r.url.href===rows[i].url.href && r.container===rows[i].container));
            if (!fresh) { groupPage(); status.textContent=t[8]; return; }
            gBrowser.addTabGroup(fresh.rows.map(r=>r.tab),{label:host});
            close();
          });
        }
      }
      function editor() {
        page(4);
        const ids = read();
        for (const id of [...ids,...defaults.filter(i=>!ids.includes(i))]) {
          const row = add("div",body);
          const label = add("label",row);
          const box = add("input",label);
          box.type="checkbox";
          box.checked=ids.includes(id);
          add("span",label,t[id]);
          box.onchange = () => { write(box.checked ? [...ids,id] : ids.filter(i=>i!==id)); editor(); };
          button(row,"↑ "+t[11],()=>{
            const index = ids.indexOf(id);
            if (index>0) { [ids[index-1],ids[index]]=[id,ids[index-1]]; write(ids); editor(); }
          }).disabled = ids.indexOf(id)<=0;
        }
        button(body,t[5],()=>{ Services.prefs.clearUserPref(pref); editor(); });
      }
      function desk(index){
        page();
        button(body,"‹ Rosavio Beta",home);
        add("h2",body,tools[index]);
        const box=add("div",body);box.className="rv-plus";
        const choice=(name,on,set)=>{
          const label=add("label",add("div",box));
          const field=add("input",label);field.type="checkbox";field.checked=on;
          add("span",label,name);
          field.onchange=e=>{if(e.isTrusted)set(field.checked);};
        };
        if(index===0){
          choice(tools[5],Services.prefs.getBoolPref(config+"mouse",false),on=>Services.prefs.setBoolPref(config+"mouse",on));
          ["←","→","↑","↓"].forEach((arrow,i)=>add("p",box,arrow+"  "+tools[i+6]).dir="auto");
          add("small",box,"80 px · 2.5 s · Alt + "+tools[5]+" → "+tools[17]);
          button(box,tools[17],()=>{open("about:rosavio-actions");close();});
        }else if(index===1){
          button(box,shield[0],()=>protection());
          const b=gBrowser.selectedBrowser, key=siteKey(b);
          if(!key){add("p",box,"HTTP(S) · "+t[12]);return;}
          add("bdi",box,cleanURL(b.currentURI.spec).origin);
          add("p",box,tools[12]);
          const flags=filters.get(key)||new Set();
          [tools[10]+" · HTTP ↑",tools[11],"JavaScript"].forEach((name,i)=>choice(name,flags.has(i),on=>{
            if(b!==gBrowser.selectedBrowser||key!==siteKey(b)){close();return;}
            if(on)flags.add(i);else flags.delete(i);
            if(flags.size)filters.set(key,flags);else filters.delete(key);
            observe(filters.size>0);
          }));
          add("small",box,tools[10]+" · "+(scope||"HTTP ↑"));
          button(box,tools[8],()=>{if(key===siteKey(b)&&b===gBrowser.selectedBrowser){close();BrowserCommands.reload();}});
        }else if(index===2){
          const writeButtons=xs=>Services.prefs.setStringPref(config+"buttons",xs.join(","));
          for(const id of ids)choice(icons[id]+" "+tools[id],order().includes(id),on=>{
            writeButtons(on?[...order(),id]:order().filter(x=>x!==id));desk(2);
          });
          for(const [i,id] of order().entries())if(i)button(box,"↑ "+tools[id],()=>{
            const xs=order();[xs[i],xs[i-1]]=[xs[i-1],xs[i]];writeButtons(xs);desk(2);
          });
          choice("⚡ / ⚡ + "+tools[14],Services.prefs.getBoolPref(config+"icons",false),on=>Services.prefs.setBoolPref(config+"icons",on));
          const label=add("label",box,tools[13]+" ");
          const select=add("select",label);
          for(const n of [0,6,12,24])add("option",select,n+" px").value=n;
          select.value=Services.prefs.getIntPref(config+"gap",6);
          select.onchange=()=>Services.prefs.setIntPref(config+"gap",Number(select.value));
          button(box,t[5],()=>{for(const name of ["buttons","icons","gap"])Services.prefs.clearUserPref(config+name);desk(2);});
          button(box,tools[17],()=>{open("about:rosavio-actions");close();});
        }else if(index===3){
          const search=add("input",box);search.type="search";search.setAttribute("aria-label",tools[3]);search.placeholder=tools[3];
          const results=add("section",box);
          button(box,tools[17],()=>{open("about:rosavio-actions");close();});
          const {RosavioActionsParent:actions}=ChromeUtils.importESModule("resource:///actors/RosavioActionsParent.sys.mjs");
          actions.layout(window).then(layout=>{
            if(!box.isConnected)return;
            const render=()=>{
              results.replaceChildren();
              const term=search.value.trim().toLocaleLowerCase(locale);
              layout.slots.forEach((action,i)=>{
                if(!action||!action.name.toLocaleLowerCase(locale).includes(term))return;
                const matches=()=>!action.site||cleanURL(gBrowser.selectedBrowser.currentURI.spec)?.origin===action.site;
                button(results,action.icon+" "+action.name,()=>{
                  if(!matches())return;
                  close();actions.run(window,i,"",layout.revision).catch(Cu.reportError);
                }).disabled=!matches();
              });
              if(!results.children.length)add("small",results,t[8]);
            };
            search.oninput=render;render();
          }).catch(()=>status.textContent=t[12]);
        }else{
          const key="rosavio-beta-spaces-v1";
          const spaces=JSON.parse(store().getCustomWindowValue(window,key)||"[]");
          if(!Array.isArray(spaces)||spaces.length>10||spaces.some(s=>typeof s?.name!=="string"||
             !s.name.trim()||s.name.length>48||!Array.isArray(s.urls)||!s.urls.length||s.urls.length>20||
             s.urls.some(url=>cleanURL(url)?.href!==url)))throw Error("Invalid workspace");
          const write=rows=>{if(rows.length)store().setCustomWindowValue(window,key,JSON.stringify(rows));else store().deleteCustomWindowValue(window,key);desk(4);};
          const urls=[...new Set(gBrowser.visibleTabs.filter(tab=>!tab.closing&&!Number(tab.getAttribute("usercontextid")))
            .map(tab=>cleanURL(tab.linkedBrowser.currentURI.spec)?.href).filter(Boolean))];
          add("p",box,tools[16]+" · HTTP(S) · "+urls.length+"/20 · "+spaces.length+"/10");
          const name=add("input",box);name.type="search";name.maxLength=48;name.placeholder=tools[14];name.setAttribute("aria-label",tools[14]);
          const storeButton=button(box,tools[15],()=>{
            if(!storeButton.disabled)write([...spaces,{name:name.value.trim(),urls}]);
          });
          name.oninput=()=>storeButton.disabled=!urls.length||urls.length>20||spaces.length>=10||!name.value.trim()||
            spaces.some(s=>s.name.toLocaleLowerCase(locale)===name.value.trim().toLocaleLowerCase(locale));
          name.oninput();
          for(const space of spaces){
            const item=add("details",box);
            add("summary",item,space.name+" · "+space.urls.length).dir="auto";
            for(const url of space.urls)add("div",item,url).dir="auto";
            button(item,t[9],()=>{
              const tabs=gBrowser.visibleTabs.filter(tab=>!Number(tab.getAttribute("usercontextid")));
              let first;
              for(const url of new Set(space.urls)){
                const found=tabs.find(tab=>!tab.closing&&tab.linkedBrowser.currentURI.spec===url);
                if(found)first??=found;
                else openWebLinkIn(url,"tab",{userContextId:0,inBackground:true});
              }
              close();if(first)gBrowser.selectedTab=first;
            });
            button(item,center[45],()=>{
              const urls=[...new Set(space.urls)];
              if(!urls.length||urls.some(url=>cleanURL(url)?.href!==url))return;
              const {BrowserWindowTracker}=ChromeUtils.importESModule("resource:///modules/BrowserWindowTracker.sys.mjs");
              BrowserWindowTracker.promiseOpenWindow({openerWindow:window}).then(win=>{
                if(win.closed)return;
                const tabs=win.gBrowser;
                const blank=tabs.selectedTab;
                const added=urls.map(url=>tabs.addTab(url,{triggeringPrincipal:Services.scriptSecurityManager.createNullPrincipal({}),userContextId:0,inBackground:true}));
                tabs.selectedTab=added[0];
                if(!blank.pinned && ["about:blank","about:home","about:newtab"].includes(blank.linkedBrowser?.currentURI.spec))
                  tabs.removeTab(blank,{animate:false});
              }).catch(Cu.reportError);
              close();
            });
            button(item,t[6],()=>{if(Services.prompt.confirm(window,tools[4],t[6]+" · "+space.name+"?"))write(spaces.filter(s=>s!==space));});
          }
        }
      }

      function downloads(){
        body.replaceChildren();
        button(body,"‹ Rosavio Beta",home);
        add("h2",body,center[44]);
        button(body,center[44]+" ↗",()=>{close();open("about:downloads")});
        const list=add("div",body);
        list.id="rv-transfers";
        const lastPercent=new WeakMap();
        const {Downloads}=ChromeUtils.importESModule("resource://gre/modules/Downloads.sys.mjs");
        const fmt=new Intl.NumberFormat(locale,{maximumFractionDigits:1});
        const time=new Intl.NumberFormat(locale,{style:"unit",unit:"second",unitDisplay:"short"});
        let busy=false;
        async function render(){
          if(!list.isConnected||busy)return;
          busy=true;
          try{
            const all=await (await Downloads.getList(Downloads.PUBLIC)).getAll();
            if(!list.isConnected)return;
            const active=all.filter(d=>!d.stopped);
            const ready = d=>resumable(d)||interrupted(d);
            const recent=[...all.filter(ready),...all.filter(d=>d.stopped&&!ready(d)).slice(-10).reverse()];
            const focus=list.contains(document.activeElement)?document.activeElement:null;
            const prev=focus?.closest("section")?.rvDownload;
            list.replaceChildren();
            if(!all.length)add("p",list,t[8]);
            for(const d of [...active,...recent]){
              const row=add("section",list);row.rvDownload=d;
              row.dataset.transfer=d.succeeded?"complete":!d.stopped?"active":d.error?"error":"paused";
              add("strong",row,PathUtils.filename(d.target.path)).dir="auto";
              if(!d.stopped&&d.hasPartialData&&d.tryToKeepPartialData){
                button(row,extra[2],()=>d.cancel().catch(()=>status.textContent=t[12]));
              }else if(interrupted(d)){
                const retry=button(row,care[0],()=>resumeInterrupted(d,row).catch(()=>status.textContent=t[12]));
                retry.className="rv-resume-source";
                retry.disabled=restart.has(d);
              }else if(resumable(d)){
                const index=pendingDownloads.indexOf(d);
                button(row,extra[3],()=>{
                  if(!resumable(d))return;
                  const i=pendingDownloads.indexOf(d);
                  if(i>=0)pendingDownloads.splice(i,1);
                  d.start().catch(()=>status.textContent=t[12]);
                });
                button(row,(index<0?"":"✓ "+(index+1)+" · ")+extra[4],()=>{prioritize(d);status.textContent=pendingDownloads.includes(d)?"✓ "+extra[4]:"";});
              }
              const bar=add("progress",row);
              bar.setAttribute("aria-label",PathUtils.filename(d.target.path));
              bar.max=100;
              if(d.succeeded||d.hasProgress)bar.value=d.succeeded?100:d.progress;
              if(d.stopped&&!d.succeeded)bar.hidden=true;
              if(!bar.hidden && (d.succeeded||d.hasProgress)){
                const ring=add("span",row);
                ring.className="rv-progress-orbit";
                ring.setAttribute("aria-hidden","true");
                ring.style.setProperty("--rv-done",Math.round(bar.value*3.6)+"deg");
                ring.textContent=new Intl.NumberFormat(locale,{style:"percent"}).format(bar.value/100);
                const previous=lastPercent.get(d);
                lastPercent.set(d,bar.value);
                if(previous!==bar.value && document.documentElement.hasAttribute("rv-motion") &&
                   window.matchMedia("(prefers-reduced-motion:no-preference)").matches){
                  ring.animate([{transform:"scale(.94)",opacity:.75},{transform:"scale(1)",opacity:1}],{duration:240,easing:"ease-out"});
                }
              }
              const speed=d.speed,remaining=d.totalBytes-d.currentBytes;
              add("small",row,d.stopped?(d.succeeded?"✓ 100 %":d.error?"⚠":"■"):
                (d.hasProgress?d.progress+" % · ":"")+(speed>0?(speed>=1048576?fmt.format(speed/1048576)+" MiB/s":fmt.format(speed/1024)+" KiB/s"):"—")+
                (speed>0&&d.hasProgress&&remaining>0?" · ≈ "+time.format(Math.ceil(remaining/speed)):""));
            }
            if(prev){
              const row=Array.from(list.children).find(r=>r.rvDownload===prev);
              const buttons=Array.from(row?.querySelectorAll("button")||[]);
              (buttons.find(b=>b.textContent===focus.textContent)||buttons[0])?.focus({preventScroll:true});
            }
          }catch{if(list.isConnected)list.textContent=t[12]}
          finally{busy=false}
        }
        render();
        const tick=setInterval(()=>list.isConnected?render():clearInterval(tick),1000);
        dialog.addEventListener("close",()=>clearInterval(tick),{once:true});
      }
      function health(){
        body.replaceChildren();
        button(body,"‹ Rosavio Beta",home);
        add("h2",body,center[43]);
        const tabs=gBrowser.visibleTabs;
        add("p",body,"Tabs · "+tabs.length+" · 💤 "+tabs.filter(tab=>tab.hasAttribute("pending")).length);
        button(body,t[3],()=>memory().catch(()=>status.textContent=t[12]));
        button(body,center[51],()=>{close();open("about:addons")});
        button(body,shield[0],protection);
        button(body,"about:processes",()=>{close();open("about:processes")});
        const {AddonManager}=ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        const info=add("p",body);
        AddonManager.getAddonsByTypes(["extension"]).then(items=>{
          const visible=items.filter(x=>!x.hidden);
          info.textContent=center[51]+" · ✓ "+visible.filter(x=>x.isActive).length+" / "+visible.length;
          for(const x of visible.filter(x=>x.appDisabled))add("div",info,"⚠ "+x.name);
        }).catch(()=>info.textContent=t[12]);
      }
      function commands(){
        const box=add("div",body);
        box.id="rv-commands";
        const q=add("input",box);
        q.type="search";q.placeholder=center[42];q.setAttribute("aria-label",center[42]);
        const results=add("div",box);
        const go=url=>()=>{close();open(url)};
        const entries=[[center[49],go("about:preferences")],[center[48],go("about:logins")],
          [center[51],go("about:addons")],[center[44],downloads],[center[43],health],
          [center[29],go("about:rosavio-control")],["uBlock Origin · "+m[0],protection],
          ["Rosenpfad",go("about:rosavio-home")],[tools[4],()=>desk(4)]];
        for(const target of body.querySelectorAll("button")){
          if(!target.disabled&&commandsByButton.has(target))entries.push([target.textContent,commandsByButton.get(target)]);
        }
        const fold=v=>v.normalize("NFKC").toLocaleLowerCase(locale);
        q.oninput=()=>{
          results.replaceChildren();
          const query=fold(q.value.trim());
          if(!query)return;
          const seen=new Set();
          for(const [name,fn] of entries){
            if(!fold(name).includes(query)||seen.has(name))continue;
            seen.add(name);
            button(results,name,fn);
          }
          if(!results.children.length)add("small",results,t[8]);
        };
        q.onkeydown=e=>{
          if(e.key==="Enter"&&!e.isComposing&&results.querySelectorAll("button").length===1){
            e.preventDefault();if(e.isTrusted)commandsByButton.get(results.querySelector("button"))();
          }
        };
        body.prepend(box);
      }
      /*ATELIER_CODE*/
      function home() {
        body.classList.remove("rv-protection");
        body.replaceChildren();
        button(body,shield[0],()=>protection()).className="rv-ad-shield";
        const actions = {0:timeline,2:groupPage,3:()=>memory().catch(()=>status.textContent=t[12]),
          7:()=>{open("about:rosavio-notes");close();},4:editor};
        for (const id of [...read(),4]) button(body,t[id],actions[id]);
        const deskMenu=add("details",body);
        deskMenu.id="rosavio-desk";
        add("summary",deskMenu,tools[2]+" · "+tools[0]+" · "+tools[4]);
        for(let id=0;id<5;id++)button(deskMenu,tools[id],()=>desk(id));
        window.RosavioPlus?.mount({body,dialog,button,add,home,status,close});
        button(body,center[43],health);
        button(body,center[44],downloads);
        atelier();
        commands();
      }

      dialog.addEventListener("close",()=>dialog.remove(),{once:true});
      document.documentElement.append(dialog);
      home();
      if(startPage>=0)desk(startPage);
      dialog.showModal();
    };
    const centerLabel="Rosavio Beta · "+({"de": "Statuscenter", "en": "Status center", "fr": "Centre de suivi", "es": "Centro de estado", "nl": "Statuscentrum", "it": "Centro di stato", "pt": "Centro de estado", "pl": "Centrum stanu", "cs": "Centrum stavu", "da": "Statuscenter", "sv": "Statuscenter", "nb": "Statussenter", "fi": "Tilakeskus", "tr": "Durum merkezi", "uk": "Центр стану", "el": "Κέντρο κατάστασης", "ja": "ステータスセンター", "ko": "상태 센터", "ar": "مركز الحالة", "he": "מרכז מצב"}[locale.split("-")[0]]||"Status center");
    const addCenter=(id,tag,host,before=null)=>{
      if(!host||document.getElementById(id))return;
      const button=document.createXULElement(tag);
      button.id=id;button.setAttribute("label",centerLabel);
      if(tag==="toolbarbutton")button.className="subviewbutton";
      button.addEventListener("command",e=>{
        if(!e.isTrusted)return;
        PanelUI.hide();open("about:rosavio-status");
      });
      host.insertBefore(button,before);
    };
    addCenter("menu_rosavioStatus","menuitem",document.getElementById("menu_HelpPopup"));
    const item = document.createXULElement("menuitem");
    item.id="rosavio-beta-library-menu";
    item.setAttribute("label","Rosavio Beta · "+t[10]);
    item.addEventListener("command",e=>{ if(e.isTrusted) show(); });
    document.getElementById("menu_ToolsPopup").append(item);
    PanelUI.ensureReady().then(()=>{
      const anchor = PanelUI.mainView.querySelector("#appMenu-rosavio-actions");
      if (!anchor || window.closed) return;
      const shortcut = document.createXULElement("toolbarbutton");
      shortcut.id = "appMenu-rosavio-beta-library";
      shortcut.className = "subviewbutton";
      shortcut.setAttribute("label",item.getAttribute("label"));
      shortcut.addEventListener("command",e=>{
        if (!e.isTrusted) return;
        PanelUI.hide();
        show();
      });
      anchor.after(shortcut);
      addCenter("appMenu-rosavio-status","toolbarbutton",anchor.parentNode,shortcut.nextSibling);
      const panel=PanelUI.mainView,host=anchor.parentNode;
      const key="browser.rosavio.beta.pinnedMenu";
      const html=(tag,parent)=>parent.appendChild(document.createElementNS("http://www.w3.org/1999/xhtml",tag));
      const tools=document.createXULElement("vbox");
      tools.id="rv-menu-tools";host.prepend(tools);
      const input=html("input",tools);
      input.type="search";input.placeholder=center[42];input.setAttribute("aria-label",center[42]);input.maxLength=80;
      const fav=html("details",tools),summary=html("summary",fav),options=html("div",fav);
      const none=html("small",tools);none.textContent=t[8];none.hidden=true;
      const entries=()=>Array.from(host.children).filter(el=>el.localName==="toolbarbutton"&&el.id&&el.getAttribute("label")&&!el.hidden);
      const fold=v=>v.normalize("NFKC").toLocaleLowerCase(locale);
      function filter(){
        const q=fold(input.value.trim());
        let count=0;
        for(const el of host.children){
          if(el===tools)continue;
          const name=el.getAttribute("label")||el.textContent;
          const match=!q||fold(name).includes(q);
          el.toggleAttribute("rv-filtered",!match);
          if(match&&!el.hidden&&el.localName==="toolbarbutton")count++;
        }
        none.hidden=!q||count>0;
      }
      function pins(){
        let ids=[];
        try{const a=JSON.parse(Services.prefs.getStringPref(key,"[]"));if(Array.isArray(a))ids=a.filter(x=>typeof x==="string")}catch{}
        options.replaceChildren();
        const update=()=>{
          summary.textContent="★ "+extra[0]+" · "+ids.length;
          for(const el of entries())el.toggleAttribute("rv-pinned",ids.includes(el.id));
        };
        for(const el of entries()){
          const label=html("label",options),check=html("input",label);
          check.type="checkbox";check.checked=ids.includes(el.id);
          check.disabled=Services.prefs.prefIsLocked(key);
          label.append(document.createTextNode(el.getAttribute("label")));
          check.onchange=e=>{
            if(!e.isTrusted||check.disabled)return;
            ids=ids.filter(id=>id!==el.id);
            if(check.checked)ids.push(el.id);
            Services.prefs.setStringPref(key,JSON.stringify(ids));update();
          };
        }
        update();filter();
      }
      input.oninput=filter;
      input.onkeydown=e=>{
        if(e.key==="Escape"&&input.value){e.preventDefault();e.stopPropagation();input.value="";filter()}
      };
      panel.addEventListener("ViewShowing",pins);
      PanelUI.panel?.addEventListener("popuphidden",e=>{
        if(e.target!==PanelUI.panel)return;
        input.value="";fav.open=false;filter();
      });
      pins();
    }).catch(error=>Cu.reportError(error));
  },{once:true});
})();
