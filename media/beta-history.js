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
