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
  // Session only. Never reload a document or send a request on the user's behalf.
  const watches = new Map();
  function indicate(){
    if(priv) return;
    const watch=watches.get(gBrowser.selectedBrowser);
    anchor.setAttribute("label", watch?.changed ? "●" : watch?.unavailable ? "⚠" : watch ? (watch.first ? "◷" : "…") : "");
    const label=watch?.changed ? t[14] : t[0];
    anchor.setAttribute("tooltiptext",label);
    anchor.setAttribute("aria-label",label);
  }
  function stop(browser){
    const state=watches.get(browser);
    if(!state) return;
    clearInterval(state.timer);
    watches.delete(browser);
    state.tab.removeAttribute("rv-watch-changed");
    indicate();
  }
  function monitor(browser){
    if(watches.has(browser)) return stop(browser);
    const tab=gBrowser.getTabForBrowser(browser);
    if(priv || !tab || browser.currentURI.scheme!=="https") return;
    const state={tab,url:browser.currentURI.spec};
    watches.set(browser,state);
    async function sample(){
      if(!tab.isConnected || tab.linkedBrowser!==browser || browser.currentURI?.spec!==state.url)
        return stop(browser);
      if(state.busy || state.changed || tab.hasAttribute("pending")) return;
      const current=browser.browsingContext?.currentWindowGlobal;
      if(!current) return;
      state.busy=true;
      try{
        const digest=await current.getActor("RosavioPlus").sendQuery("RosavioPlus:Watch");
        if(watches.get(browser)!==state || current!==browser.browsingContext?.currentWindowGlobal ||
           browser.currentURI?.spec!==state.url) return;
        state.unavailable=!digest;
        if(!digest) return;
        if(!state.first) state.first=digest;
        else if(state.first!==digest){
          state.changed=true;
          tab.setAttribute("rv-watch-changed","true");
        }
      } catch { state.unavailable=true; }
      finally {state.busy=false;indicate();}
    }
    state.timer=setInterval(sample,30000);
    sample();
    indicate();
  }
  tabs.addEventListener("TabClose",e=>stop(e.target.linkedBrowser));
  tabs.addEventListener("TabSelect",indicate);
  window.addEventListener("unload",()=>{for(const browser of watches.keys()) stop(browser);},{once:true});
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
      if(blocked>0){
        const details=document.createElementNS("http://www.w3.org/1999/xhtml","details");
        details.id="rv-blocked-radar";
        const summary=document.createElementNS(details.namespaceURI,"summary");
        summary.textContent=t[2]+" · "+uri.displayHost;
        details.append(summary);
        try{
          const hosts=new Set();
          for(const [origin,rows] of Object.entries(JSON.parse(browser.getContentBlockingLog()))){
            if(!rows.some(row=>row[1]===true))continue;
            try{const u=new URL(origin);if(/^https?:$/.test(u.protocol))hosts.add(u.hostname)}catch{}
          }
          for(const host of [...hosts].sort()){
            const item=document.createElementNS(details.namespaceURI,"div");
            item.textContent=host;item.dir="ltr";details.append(item);
          }
          if(hosts.size)box.append(details);
        }catch{}
      }
      line(t[4] + " · " + denied);
      if(!priv && uri.scheme==="https"){
        if(watches.get(browser)?.unavailable) line("⚠ " + t[15]);
        if(watches.get(browser)?.changed) line("● " + t[14]);
        action(watches.has(browser)?t[13]:t[12],()=>monitor(browser),"watch");
      }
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
    const memory=x(box,"description","memory");
    memory.hidden=true;
    const global=browser.browsingContext?.currentWindowGlobal;
    if(global && !priv && ["http","https"].includes(uri.scheme)){
      ChromeUtils.requestProcInfo().then(info=>{
        if(!memory.isConnected||browser!==gBrowser.selectedBrowser||browser.browsingContext?.currentWindowGlobal!==global)return;
        const proc=info.children.find(p=>p.pid===global.osPid);
        if(!Number.isFinite(proc?.memory)||proc.memory<=0)return;
        memory.textContent=window.rvOrbitWords[2]+" · "+new Intl.NumberFormat(locale,{maximumFractionDigits:1}).format(proc.memory/1048576)+" MiB";
        memory.hidden=false;
      }).catch(()=>{});
    }
    action(t[5] + " · CPU / RAM", performanceView, "performance");
    action((rail.hidden ? "" : "✓ ") + t[8],toggle,"toggle");
  }
  const dismiss = () => panel.hidePopup();
  tabs.addEventListener("TabSelect",dismiss);
  const listener = {onLocationChange(){
    dismiss();
    for(const [browser,state] of watches) if(browser.currentURI?.spec!==state.url) stop(browser);
    indicate();
  }};
  gBrowser.addProgressListener(listener);
  window.addEventListener("unload", () => gBrowser.removeProgressListener(listener), {once:true});
}, {once:true});
