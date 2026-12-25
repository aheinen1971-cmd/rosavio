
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
