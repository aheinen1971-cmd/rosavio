// Reuse Fluent headings. Never change preferences, move controls or persist fold state.
(() => {
  const root = document.getElementById("preferences-root");
  if (!root) return;
  const selector = "setting-group > moz-card[type=default] > moz-fieldset[hasheading]";
  function expand(button, open) {
    button.setAttribute("aria-expanded", String(open));
    button.textContent = open ? "−" : "+";
  }
  function refresh() {
    for (const field of root.querySelectorAll(selector)) {
      const group = field.closest("setting-group");
      const pane = group.closest("setting-pane");
      const label = field.getAttribute("label")?.trim();
      let button = group.querySelector(":scope > .rv-fold");
      if (!pane || pane.onSearchPane || !label || group.inSubPane ||
          !field.querySelector(":scope > setting-control")) {
        button?.remove();
        continue;
      }
      if (!button) {
        button = document.createElementNS("http://www.w3.org/1999/xhtml", "button");
        button.className = "rv-fold";
        button.type = "button";
        expand(button, true);
        button.addEventListener("click", () => {
          expand(button, button.getAttribute("aria-expanded") !== "true");
        });
        group.prepend(button);
      }
      if (button.getAttribute("aria-label") !== label) {
        button.setAttribute("aria-label", label);
        button.title = label;
      }
    }
  }
  function reveal() {
    for (const button of root.querySelectorAll('.rv-fold[aria-expanded="false"]')) {
      expand(button, true);
    }
  }
  window.addEventListener("hashchange", reveal);
  root.addEventListener("input", event => {
    if (event.composedPath().some(el => el.id === "searchInput" || el.localName === "moz-input-search")) reveal();
  }, true);
  const observer = new MutationObserver(records => {
    if (records.some(r => r.target.localName === "moz-fieldset" ||
        [...r.addedNodes].some(n => n.nodeType === 1 && (n.matches("setting-pane,setting-group,moz-card,moz-fieldset,setting-control") || n.querySelector("setting-group"))))) refresh();
  });
  observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ["label", "hasheading"] });
  refresh();
})();

// Local shortcuts supplement native search without changing its query or settings.
function rosavioShortcuts(query, language) {
  const {text,locale} = RosavioWorkspaceL10n.forLocale(language);
  const normalize = s => s.toLocaleLowerCase(locale).normalize("NFKD")
    .replace(/\p{M}/gu,"").replaceAll("ß","ss").trim();
  const terms = normalize(query).split(/\s+/);
  if (terms.join("").length < 2) return [];
  return [
    ["Schrift größer","appearance","zoom text größer groesser schrift vergrößern text size font bigger"],
    ["Startseite ändern","home","startseite homepage start page"],
    ["Downloads speichern","downloads","download ordner speichern speicherort folder save"],
    ["Passwörter verwalten","passwordsAutofill","passwort kennwort password login"]
  ].filter(([key,,aliases]) => terms.every(t => normalize(text(key)+" "+aliases).includes(t)))
    .map(([key,id]) => [text(key),id]);
}
(() => {
  const input = document.getElementById("searchInput");
  const pane = document.getElementById("mainPrefPane");
  if (!input || !pane) return;
  const html = tag => document.createElementNS("http://www.w3.org/1999/xhtml",tag);
  const box = html("div");
  box.id = "rv-shortcuts";
  box.setAttribute("aria-live","polite");
  pane.before(box);
  function refreshLinks(){
    box.replaceChildren();
    for(const [label,id] of rosavioShortcuts(input.value || "", Services.locale.appLocaleAsBCP47)){
      const button = html("button");
      button.type="button";
      button.textContent=label+" ↗";
      button.onclick=()=>{
        input.value="";
        box.replaceChildren();
        const category=id==="passwordsAutofill" ? "passwords-autofill" : id;
        const nav=document.getElementById("category-"+category)?.shadowRoot?.querySelector("button");
        if (nav) nav.click();
        else location.hash=id;
      };
      box.append(button);
    }
  }
  input.addEventListener("input",refreshLinks);
  window.addEventListener("hashchange",refreshLinks);
})();
