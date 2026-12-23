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
      function timeline() {
        page(0);
        const rows = history();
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
        const actions = {0:timeline,2:groupPage,3:()=>{open("about:processes");close();},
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
