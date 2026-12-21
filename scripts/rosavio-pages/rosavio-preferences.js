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
