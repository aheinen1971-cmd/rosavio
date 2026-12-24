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
  function eligible(tabs) {
    return tabs.flatMap(tab => {
      if (tab.closing || tab.hidden || tab.pinned || tab.splitView || tab.group ||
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
  function validate(raw) {
    const items = JSON.parse(raw || "[]");
    if (!Array.isArray(items) || items.length > 10 || !items.every(x =>
        Number.isSafeInteger(x?.at) && x.at > 0 && x.at < 8640000000000000 &&
        Array.isArray(x.urls) && x.urls.length > 0 && x.urls.length <= 20 &&
        x.urls.every(url => cleanURL(url)?.href === url))) throw Error("Invalid snapshot");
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
    const show = () => {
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
      const button = (parent,title,fn) => {
        const b = add("button",parent,title);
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
      function protection(help=false) {
        page();
        button(body,"‹ Rosavio Beta",home);
        add("h2",body,m[help?1:0]);
        const site = cleanURL(gBrowser.selectedBrowser.currentURI.spec);
        if(site) add("bdi",body,site.hostname);
        const id = "uBlock0@raymondhill.net";
        const policy = WebExtensionPolicy.getByID(id);
        const widget = document.getElementById("ublock0_raymondhill_net-browser-action");
        const count = widget?.getAttribute("badge") || widget?.querySelector("[badge]")?.getAttribute("badge");
        if (!policy?.active) {
          add("p",body,"uBlock Origin · "+t[12]);
          button(body,"about:addons",()=>{open("about:addons");close();});
          return;
        }
        if(help) add("p",body,m[3]);
        else if(site && count) add("p",body,m[2]+" · "+count);
        button(body,"uBlock Origin · "+m[2],()=>{
          const {ExtensionParent} = ChromeUtils.importESModule("resource://gre/modules/ExtensionParent.sys.mjs");
          const action = ExtensionParent.apiManager.global.browserActionFor(policy.extension);
          if(!action) { status.textContent=t[12];return; }
          close();
          action.triggerAction(window);
        });
        if(!help) button(body,m[1],()=>protection(true));
      }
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
          byPid.get(pid).push(tab.label);
        }
        for(const proc of [info,...info.children].sort((a,b)=>b.memory-a.memory)){
          if(!byPid.has(proc.pid)||!Number.isFinite(proc.memory))continue;
          const row=add("details",list);
          const names=byPid.get(proc.pid);
          const size=(proc.memory/1048576).toLocaleString(locale,{maximumFractionDigits:1});
          add("summary",row,size+" MiB · "+names.length+" × "+names[0]).dir="auto";
          for(const name of names)add("bdi",add("div",row),name);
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
        const urls = [...new Set(eligible(gBrowser.visibleTabs).filter(r=>r.container==="0").map(r=>r.url.href))];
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
          save([{at:Date.now(),urls:urls.filter(url=>selected.has(url))},...rows]);
          timeline();
        });
        function updateCount(){
          storeButton.textContent = t[1]+" · "+selected.size+"/20 · "+rows.length+"/10";
          storeButton.disabled = !selected.size || selected.size>20 || rows.length>=10;
        }
        updateCount();
        rows.forEach((row,i)=>{
          const info = add("details",body);
          add("summary",info,new Date(row.at).toLocaleString(locale)+" · "+row.urls.length);
          for (const url of row.urls) add("div",info,url).dir="auto";
          button(info,t[9],()=>{
            const current = new Set(gBrowser.visibleTabs.filter(tab=>!Number(tab.getAttribute("usercontextid"))).map(tab=>tab.linkedBrowser.currentURI.spec));
            for (const url of new Set(row.urls)) if (!current.has(url))
              openWebLinkIn(url,"tab",{inBackground:true,userContextId:0});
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
      function home() {
        body.replaceChildren();
        button(body,m[0],()=>protection());
        const actions = {0:timeline,2:groupPage,3:()=>memory().catch(()=>status.textContent=t[12]),
          7:()=>{open("about:rosavio-notes");close();},4:editor};
        for (const id of [...read(),4]) button(body,t[id],actions[id]);
        window.RosavioPlus?.mount({body,dialog,button,add,home,status,close});
      }

      dialog.addEventListener("close",()=>dialog.remove(),{once:true});
      document.documentElement.append(dialog);
      home();
      dialog.showModal();
    };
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
    }).catch(error=>Cu.reportError(error));
  },{once:true});
})();
