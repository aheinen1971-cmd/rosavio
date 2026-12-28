// SPDX-License-Identifier: MPL-2.0
// Filter the existing queue in place. Never query the user's browser-wide history.
(async () => {
  const hints = {
    de:"Downloads durchsuchen", en:"Search downloads", fr:"Rechercher dans les téléchargements",
    es:"Buscar en descargas", nl:"Downloads doorzoeken", it:"Cerca nei download",
    pt:"Pesquisar transferências", pl:"Przeszukaj pobrane pliki", cs:"Hledat ve stahování",
    da:"Søg i downloads", sv:"Sök i hämtningar", nb:"Søk i nedlastinger",
    fi:"Hae latauksista", tr:"İndirilenlerde ara", uk:"Пошук у завантаженнях",
    el:"Αναζήτηση στις λήψεις", ja:"ダウンロードを検索", ko:"다운로드 검색",
    ar:"البحث في التنزيلات", he:"חיפוש בהורדות"
  };
  const win = await browser.windows.getCurrent();
  if (win.incognito !== false) return;
  const background = await browser.runtime.getBackgroundPage();
  const controller = background.getYouTubeController(win.id,false);
  const lang = browser.i18n.getUILanguage().split(/[-_]/)[0];
  const main = document.querySelector("main");
  const sortNames = {
  "de": [
    "Download-Ordner",
    "Aus",
    "Nach Website",
    "Nach Datum"
  ],
  "en": [
    "Download folders",
    "Off",
    "By site",
    "By date"
  ],
  "fr": [
    "Dossiers de téléchargement",
    "Désactivé",
    "Par site",
    "Par date"
  ],
  "es": [
    "Carpetas de descarga",
    "Desactivado",
    "Por sitio",
    "Por fecha"
  ],
  "nl": [
    "Downloadmappen",
    "Uit",
    "Per website",
    "Per datum"
  ],
  "it": [
    "Cartelle di download",
    "Disattivata",
    "Per sito",
    "Per data"
  ],
  "pt": [
    "Pastas de transferência",
    "Desativada",
    "Por site",
    "Por data"
  ],
  "pl": [
    "Foldery pobierania",
    "Wyłączone",
    "Według witryny",
    "Według daty"
  ],
  "cs": [
    "Složky stahování",
    "Vypnuto",
    "Podle webu",
    "Podle data"
  ],
  "da": [
    "Downloadmapper",
    "Fra",
    "Efter websted",
    "Efter dato"
  ],
  "sv": [
    "Hämtningsmappar",
    "Av",
    "Efter webbplats",
    "Efter datum"
  ],
  "nb": [
    "Nedlastingsmapper",
    "Av",
    "Etter nettsted",
    "Etter dato"
  ],
  "fi": [
    "Latauskansiot",
    "Pois",
    "Sivuston mukaan",
    "Päivämäärän mukaan"
  ],
  "tr": [
    "İndirme klasörleri",
    "Kapalı",
    "Siteye göre",
    "Tarihe göre"
  ],
  "uk": [
    "Теки завантажень",
    "Вимкнено",
    "За сайтом",
    "За датою"
  ],
  "el": [
    "Φάκελοι λήψεων",
    "Ανενεργή",
    "Ανά ιστότοπο",
    "Ανά ημερομηνία"
  ],
  "ja": [
    "ダウンロード先",
    "オフ",
    "サイト別",
    "日付別"
  ],
  "ko": [
    "다운로드 폴더",
    "끄기",
    "사이트별",
    "날짜별"
  ],
  "ar": [
    "مجلدات التنزيل",
    "متوقف",
    "حسب الموقع",
    "حسب التاريخ"
  ],
  "he": [
    "תיקיות הורדה",
    "כבוי",
    "לפי אתר",
    "לפי תאריך"
  ]
};
  if(background.getQueue) {
    const queue=await background.getQueue(win.id);
    const label=document.createElement("label");
    const [title,...options]=sortNames[lang]||sortNames.en;
    label.textContent=title+" ";
    const select=document.createElement("select");
    select.id="beta-sort-mode";
    const choices=["off","site","date"];
    choices.forEach((value,i)=>select.add(new Option(options[i],value)));
    label.append(select);
    document.querySelector("#ask-folder").closest("label").after(label);
    const key="rosavio.beta.sort";
    const apply=value=>{
      select.value=choices.includes(value)?value:"off";
      queue.rosavioSortMode=select.value;
      controller.setSortMode(select.value);
    };
    try {apply(localStorage.getItem(key));}catch {apply("off");}
    select.onchange=()=>{apply(select.value);try{localStorage.setItem(key,select.value);}catch{}};
    window.addEventListener("storage",e=>{if(e.key===key)apply(e.newValue);});
  }
  const input = document.createElement("input");
  input.type = "search";
  input.dir = "auto";
  input.autocomplete = "off";
  input.placeholder = hints[lang] || hints.en;
  input.setAttribute("aria-label",input.placeholder);
  const results = document.createElement("ul");
  const count = document.createElement("output");
  main.before(input,count,results);
  const fold = value => value.normalize("NFKC").toLocaleLowerCase(lang);
  function filter() {
    const term = fold(input.value.trim());
    let found = 0;
    for (const row of main.children) {
      const match = !term || fold(row.textContent).includes(term) ||
        [...row.querySelectorAll("input")].some(field=>fold(field.value).includes(term));
      row.hidden = !match;
      if (match) found++;
    }
    const names = controller.recentNames();
    results.replaceChildren();
    for (const name of names) {
      if (!fold(name).includes(term)) continue;
      const li = document.createElement("li");
      li.dir = "auto";
      li.textContent = "YouTube · "+name;
      const item=controller.recentCard(name);
      if(item){
        li.style.cssText="display:flex;align-items:center;gap:8px;overflow-wrap:anywhere;padding-block:6px";
        if(item.src){
          const image=document.createElement("img");image.src=item.src;image.alt="";
          image.width=80;image.height=45;image.style.borderRadius="8px";li.prepend(image);
        }
        const again=document.createElement("button");again.textContent="↻";
        again.title=document.querySelector("#youtube-detect")?.textContent||"YouTube";
        again.setAttribute("aria-label",again.title+" · "+name);
        again.onclick=e=>{if(e.isTrusted)controller.revisit(name,item.url)};
        li.append(again);
      }
      results.append(li);
      found++;
    }
    results.hidden = !results.childElementCount;
    const label = term ? " "+found+" / "+(names.length+main.childElementCount) : "";
    if (count.textContent !== label) count.textContent = label;
  }
  input.addEventListener("input",filter);
  const observer = new MutationObserver(filter);
  observer.observe(main,{childList:true});
  const unsubscribe = controller.subscribe(state=>{if(state.phase==="saved") filter();});
  window.addEventListener("pagehide",()=>{observer.disconnect();unsubscribe();},{once:true});
  filter();
})();
