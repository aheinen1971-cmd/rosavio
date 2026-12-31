// SPDX-License-Identifier: MPL-2.0
;window.addEventListener("load", () => {
  const words = null /*SITE_WORDS*/;
  const locale = Services.locale.appLocaleAsBCP47;
  const t = words[locale] || words["en-US"];
  const byId = id => document.getElementById(id);
  const x = (parent, tag, id) => {
    const item = document.createXULElement(tag);
    if (id) item.id = "rv-site-" + id;
    parent.append(item);
    return item;
  };
  function button(parent, label, action, id) {
    const b = x(parent, "toolbarbutton", id);
    b.setAttribute("label", label);
    b.setAttribute("tooltiptext", label);
    b.addEventListener("command", e => { if (e.isTrusted) action(); });
    return b;
  }
  const priv = PrivateBrowsingUtils.isWindowPrivate(window);
  if (priv) document.documentElement.setAttribute("rv-private-aurora", "true");
  const panel = x(byId("mainPopupSet"), "panel", "panel");
  panel.setAttribute("type", "arrow");
  const box = x(panel, "vbox", "body");
  const anchor = button(byId("page-action-buttons"), t[0], () => {
    if (panel.state === "open") return panel.hidePopup();
    populate();
    panel.openPopup(anchor, "bottomright topright");
  }, "open");
  anchor.setAttribute("aria-label", t[0]);
  anchor.setAttribute("image","chrome://branding/content/icon32.png");
  anchor.setAttribute("aria-haspopup", "dialog");
  anchor.setAttribute("label", priv ? t[7] : "");
  const rail = x(byId("browser"), "vbox", "rail");
  rail.hidden = true;
  const tabs = gBrowser.tabContainer;
  const events = ["TabSelect","TabOpen","TabClose","TabAttrModified","TabShow","TabHide","TabMove"];
  let frame;
  function refresh() {
    if (!rail.hidden && !frame) frame = requestAnimationFrame(() => {
      frame = null;
      if (rail.hidden) return;
      const list = byId("rv-site-tabs");
      const pos = list.scrollTop;
      list.replaceChildren();
      for (const tab of gBrowser.visibleTabs) {
        const b = button(list, tab.label, () => {
          if (!tab.closing && tab.isConnected) gBrowser.selectedTab = tab;
        });
        b.setAttribute("aria-pressed", String(tab.selected));
        b.setAttribute("crop","end");
      }
      list.scrollTop = pos;
    });
  }
  function toggle() {
    rail.hidden = !rail.hidden;
    for (const ev of events) {
      if (rail.hidden) tabs.removeEventListener(ev,refresh);
      else tabs.addEventListener(ev,refresh);
    }
    rail.replaceChildren();
    if (rail.hidden) return;
    button(rail, "× " + t[8], toggle, "close");
    button(rail, "⇄ " + t[9], () => {
      const area = byId("browser");
      if (area.firstElementChild === rail) area.append(rail);
      else area.prepend(rail);
    }, "side");
    const nav = x(rail,"hbox");
    for (const [icon,id,fn] of [
      ["←","back-button",()=>BrowserCommands.back()],
      ["→","forward-button",()=>BrowserCommands.forward()],
      ["↻","reload-button",()=>BrowserCommands.reload()],
      ["+","tabs-newtab-button",()=>BrowserCommands.openTab()],
    ]) {
      const ctl = button(nav,icon,fn);
      const title = byId(id)?.getAttribute("aria-label") || byId(id)?.getAttribute("tooltiptext") || byId(id)?.getAttribute("label") || icon;
      ctl.setAttribute("tooltiptext",title);
      ctl.setAttribute("aria-label",title);
    }
    button(rail, t[10], () => window.openTrustedLinkIn("about:downloads","tab"));
    button(rail, t[5], performanceView);
    x(rail,"vbox","tabs");
    refresh();
  }
  function performanceView() {
    window.openTrustedLinkIn("about:processes","tab");
  }
  function populate() {
    box.replaceChildren();
    const browser = gBrowser.selectedBrowser;
    const uri = browser.currentURI;
    function line(text) {
      const node = x(box,"description");
      node.textContent = text;
    }
    function action(text, fn, id) {
      button(box,text,() => {
        panel.hidePopup();
        if (browser === gBrowser.selectedBrowser && browser.currentURI.equals(uri)) fn();
      },id);
    }
    if (priv) line("✦ " + t[7]);
    if (["https","http"].includes(uri.scheme)) {
      line(t[3] + " · " + uri.prePath);
      if (/^about:(neterror|certerror)\?/.test(browser.documentURI?.spec)) {
        const code = new URL(browser.documentURI.spec).searchParams.get("e");
        line("⚠ " + browser.contentTitle + " · " + (code && /^[a-zA-Z0-9_-]{1,60}$/.test(code) ? code : uri.scheme));
      }
      let blocked = "—", denied = "—";
      try {
        blocked = Object.values(JSON.parse(browser.getContentBlockingLog()))
          .filter(rows => rows.some(row => row[1] === true)).length;
      } catch {}
      try {
        const {SitePermissions} = ChromeUtils.importESModule("resource:///modules/SitePermissions.sys.mjs");
        denied = SitePermissions.getAllForBrowser(browser).filter(p => p.state === SitePermissions.BLOCK).length;
      } catch {}
      line(t[11] + " · " + blocked);
      line(t[4] + " · " + denied);
      action(t[1], () => BrowserCommands.pageInfo(null,"permTab"), "permissions");
      action(t[2], () => gProtectionsHandler.trustPanelEnabledPref ? gTrustPanelHandler.showPopup() : gProtectionsHandler.showProtectionsPopup(), "protection");
    } else line(t[0]);
    const loaded = gBrowser.visibleTabs.filter(tab => !tab.hasAttribute("pending"));
    line(t[6] + " · " + loaded.length + " / " + gBrowser.visibleTabs.length);
    const hosts = new Map();
    for (const tab of loaded) {
      const current = tab.linkedBrowser.currentURI;
      if (current && ["http","https"].includes(current.scheme)) {
        hosts.set(current.asciiHost,(hosts.get(current.asciiHost)||0)+1);
      }
    }
    for (const [host,count] of [...hosts].sort((a,b)=>b[1]-a[1]).slice(0,3)) {
      line(host + " × " + count);
    }
    action(t[5] + " · CPU / RAM", performanceView, "performance");
    action((rail.hidden ? "" : "✓ ") + t[8],toggle,"toggle");
  }
  const dismiss = () => panel.hidePopup();
  tabs.addEventListener("TabSelect",dismiss);
  const listener = {onLocationChange: dismiss};
  gBrowser.addProgressListener(listener);
  window.addEventListener("unload", () => gBrowser.removeProgressListener(listener), {once:true});
}, {once:true});
