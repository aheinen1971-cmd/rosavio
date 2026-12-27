// SPDX-License-Identifier: MPL-2.0
// AMO selects its installation UI from the document request's User-Agent.
// Restrict compatibility to our own Beta token and this window's HTTPS catalogue.
(() => {
  const topic = "http-on-modify-request";
  const observer = {
    observe(subject) {
      try {
        const channel = subject.QueryInterface(Ci.nsIHttpChannel);
        if (channel.URI.prePath !== "https://addons.mozilla.org" ||
            channel.loadInfo.externalContentPolicyType !== Ci.nsIContentPolicy.TYPE_DOCUMENT ||
            channel.loadInfo.browsingContext?.topChromeWindow !== window) return;
        const ua = channel.getRequestHeader("User-Agent");
        const match = ua.match(/\brv:(\d+\.\d+)\) Gecko\/\d+ RosavioBeta\/\d+(?:\.\d+)*$/);
        if (!match) return;
        channel.setRequestHeader("User-Agent",
          ua.replace(/RosavioBeta\/[^ ]+$/, "Firefox/" + match[1]), false);
      } catch {
        // Leave the original request intact if a tab is already closing.
      }
    },
  };
  Services.obs.addObserver(observer, topic);
  window.addEventListener("unload", () => Services.obs.removeObserver(observer, topic), {once:true});
})();
window.RosavioControlHost = (() => {
  const words=(null /*CENTER*/)[Services.locale.appLocaleAsBCP47];
  window.rosavioCenterWords=words;
  const title = "Rosavio · "+words[29];
  const byId = id => document.getElementById(id);
  const xul = tag => document.createXULElement(tag);
  const tab = () => gBrowser.selectedBrowser;
  let actions, Control, layout, bar, items, menu, popup, stopButton, tracking = false;
  let drag, gestures = false, timer;
  const available = item => item && Control.matches(item.site, tab().currentURI.spec);
  function run(index, revision, selection = "") {
    actions.run(window, index, selection, revision).catch(() => {
      if (!window.closed) Services.prompt.alert(window, title,
        words[38]);
    });
  }

  function stop() {
    if (!timer) return;
    clearTimeout(timer.id);
    timer = null;
    stopButton.hidden = true;
    update();
  }
  function start(browser, url, seconds) {
    stop();
    if (browser !== tab() || browser.currentURI.spec !== url) return;
    const job = timer = {browser, url};
    function tick() {
      if (job !== timer) return;
      if (window.closed || browser !== tab() || browser.currentURI.spec !== url) {
        stop();
        return;
      }
      // Never replay a form submission. Only request the confirmed address via GET.
      if (document.hasFocus() && !gBrowser.selectedTab.hasAttribute("busy") &&
          !gBrowser.selectedTab.hasAttribute("soundplaying")) {
        try {
          openWebLinkIn(url, "current", {
            userContextId:browser.browsingContext.originAttributes.userContextId,
          });
        } catch { stop(); return; }
      }
      if (timer === job) job.id = setTimeout(tick, seconds * 1000);
    }
    job.id = setTimeout(tick, seconds * 1000);
    stopButton.setAttribute("label", "■ " + (words[39]) +
      " · " + seconds / 60 + " min");
    stopButton.hidden = false;
    update();
  }
  function prepare(action, browser, settings, selection) {
    if (!actions || browser !== tab() || PrivateBrowsingUtils.isWindowPrivate(window)) return null;
    const url = browser.currentURI.spec;
    if (action === "timer") {
      if (timer?.browser === browser) return stop;
      const u = new URL(url);
      if (!["http:","https:"].includes(u.protocol) || u.username || u.password) return null;
      const interval = settings.interval;
      const question = words[41].replace("%",String(interval/60));
      if (!Services.prompt.confirm(window, title, question + "\n\n" + u.origin)) return null;
      return () => start(browser, url, interval);
    }
    if (action !== "search") return null;
    const query = {value:selection};
    const prompt = (words[40]+" ") + settings.engines.join(", ");
    if (!Services.prompt.prompt(window, title, prompt, query, null, {}) || !query.value.trim()) return null;
    const urls = Control.search(settings.engines, query.value);
    const userContextId = browser.browsingContext.originAttributes.userContextId;
    return () => {
      for (const [i, target] of urls.entries()) {
        if (browser !== tab() || browser.currentURI.spec !== url) return;
        openWebLinkIn(target, "tab", {userContextId, inBackground:i !== urls.length - 1});
      }
    };
  }

  function itemNode(tag, item, i, selection = "") {
    const node = xul(tag);
    const revision = layout.revision;
    const label = item.icon + " " + item.name;
    node.setAttribute("label", tag === "toolbarbutton" && layout.compact ? item.icon : label);
    node.setAttribute("aria-label", item.name);
    node.setAttribute("tooltiptext", label);
    node.addEventListener("command", event => {
      if (event.isTrusted && event.target === node && available(item)) run(i, revision, selection);
    });
    return node;
  }
  function showMenu(event) {
    if (event.target !== menu || !layout) return;
    popup.replaceChildren();
    const ctx = gContextMenu;
    if (ctx?.browser === tab() && !ctx.onPassword && !ctx.onTextInput &&
        ["http","https"].includes(tab().currentURI.scheme)) {
      const selection = ctx.isTextSelected ? (ctx.selectionInfo?.fullText || "").trim().slice(0,512) : "";
      layout.slots.forEach((item, i) => {
        if (item?.menu && available(item)) popup.append(itemNode("menuitem", item, i, selection));
      });
    }
    popup.parentNode.hidden = !popup.childElementCount;
  }
  function down(event) {
    drag = null;
    if (!event.isTrusted || !event.altKey || event.button !== 2 ||
        event.ctrlKey || event.shiftKey || event.metaKey || event.target !== tab()) return;
    drag = {x:event.screenX, y:event.screenY, browser:tab(),
      global:tab().browsingContext.currentWindowGlobal, time:event.timeStamp};
    event.preventDefault();
  }
  function context(event) {
    if (event.isTrusted && event.altKey && event.target === tab() && event.button === 2) {
      event.preventDefault();
      event.stopPropagation();
    }
  }
  function cancel() { drag = null; }
  function up(event) {
    const from = drag;
    drag = null;
    if (!event.isTrusted || !from || !event.altKey || event.button !== 2 ||
        event.target !== tab() || tab() !== from.browser || event.timeStamp - from.time > 3000 ||
        from.global !== tab().browsingContext.currentWindowGlobal) return;
    const dir = Control.direction(event.screenX-from.x, event.screenY-from.y);
    if (!dir) return;
    const i = layout.slots.findIndex(item => item?.gesture === dir && available(item));
    if (i !== -1) run(i, layout.revision);
  }
  function toggleGestures(on) {
    if (gestures === on) return;
    gestures = on;
    cancel();
    for (const [name, fn] of [["mousedown",down],["mouseup",up],["contextmenu",context],["blur",cancel]]) {
      window[on ? "addEventListener" : "removeEventListener"](name, fn, true);
    }
  }
  const progress = {
    onLocationChange(webProgress) {
      if (webProgress?.isTopLevel) changedPage();
    }
  };
  function changedPage() {
    cancel();
    if (timer && (timer.browser !== tab() || timer.url !== tab().currentURI.spec)) stop();
    for (const node of items.children) node.hidden = !available(layout.slots[node.slotIndex]);
    bar.hidden = !timer && !Array.from(items.children).some(node => !node.hidden);
  }
  function watch(on) {
    if (tracking === on) return;
    tracking = on;
    if (on) {
      gBrowser.addProgressListener(progress);
      gBrowser.tabContainer.addEventListener("TabSelect", changedPage);
      gBrowser.tabContainer.addEventListener("TabClose", closing);
    } else {
      gBrowser.removeProgressListener(progress);
      gBrowser.tabContainer.removeEventListener("TabSelect", changedPage);
      gBrowser.tabContainer.removeEventListener("TabClose", closing);
    }
  }
  function closing(event) {
    if (timer && event.target.linkedBrowser === timer.browser) stop();
  }
  function update() {
    watch(!!timer || layout.slots.some(item => item?.site && item.toolbar));
    changedPage();
  }
  async function refresh() {
    const next = await actions.layout(window);
    if (window.closed || (layout && next.revision < layout.revision)) return;
    stop();
    layout = next;
    cancel();
    const root = document.documentElement;
    root.toggleAttribute("rosavio-compact", layout.compact);
    bar.setAttribute("accent", layout.accent);
    items.replaceChildren();
    layout.slots.forEach((item, i) => {
      if (!item?.toolbar) return;
      const button = itemNode("toolbarbutton", item, i);
      button.slotIndex = i;
      items.append(button);
    });
    toggleGestures(layout.slots.some(item => item?.gesture));
    update();
  }
  window.addEventListener("load", async () => {
    if (PrivateBrowsingUtils.isWindowPrivate(window)) return;
    ({RosavioActionsParent:actions} = ChromeUtils.importESModule("resource:///actors/RosavioActionsParent.sys.mjs"));
    ({Control} = ChromeUtils.importESModule("resource:///actors/RosavioControl.sys.mjs"));
    bar = xul("hbox");
    bar.id = "rosavio-control-bar";
    bar.hidden = true;
    items = xul("hbox");
    stopButton = xul("toolbarbutton");
    stopButton.hidden = true;
    stopButton.addEventListener("command", e => { if (e.isTrusted) stop(); });
    bar.append(stopButton, items);
    byId("navigator-toolbox").append(bar);
    menu = byId("contentAreaContextMenu");
    const submenu = xul("menu");
    submenu.hidden = true;
    submenu.setAttribute("label", title);
    popup = xul("menupopup");
    submenu.append(popup);
    menu.append(submenu);
    menu.addEventListener("popupshowing", showMenu);
    menu.addEventListener("popuphidden", event => {
      if (event.target === menu) popup.replaceChildren();
    });
    const sync = () => refresh().catch(error => Cu.reportError(error));
    Services.obs.addObserver(sync, "rosavio-actions-changed");
    window.addEventListener("unload", () => {
      Services.obs.removeObserver(sync, "rosavio-actions-changed");
      if (timer) clearTimeout(timer.id);
      timer = null;
      watch(false);
      toggleGestures(false);
    }, {once:true});
    await sync();
  }, {once:true});
  return Object.freeze({title, prepare});
})();

// Preview only the local hostname of a visible web bookmark. Never fetch pages.
(() => {
  const selector="#bookmarksMenuPopup,#BMB_bookmarksPopup,#PlacesToolbarItems";
  const hosts=new WeakMap();
  for(const type of ["popupshown","popuphidden"]) document.addEventListener(type,event=>{
    const popup=event.target;
    if(popup.localName!=="menupopup")return;
    if(type==="popupshown"){
      if(!popup.closest(selector)||!document.documentElement.hasAttribute("rv-menus")||
         document.documentElement.hasAttribute("privatebrowsingmode"))return;
      if(hosts.has(popup))return;
      const observer=new MutationObserver(refresh);
      observer.observe(popup,{childList:true});
      hosts.set(popup,observer);
    }else{
      const observer=hosts.get(popup);
      if(!observer)return;
      observer.disconnect();
      hosts.delete(popup);
    }
    refresh();
    function refresh(){
      for(const item of popup.children){
        if(item.localName!=="menuitem")continue;
        item.removeAttribute("rv-bookmark-host");
        if(type==="popuphidden")continue;
        try{
          const uri=item._placesNode?.uri;
          if(!/^https?:[/][/]/i.test(uri||""))continue;
          const host=new URL(uri).hostname;
          if(host)item.setAttribute("rv-bookmark-host",host);
        }catch{}
      }
    }
  },true);
})();

;(() => {
  const dates = new Intl.DateTimeFormat(Services.locale.appLocaleAsBCP47,{dateStyle:"medium"});
  window.addEventListener("popupshown", event => {
    const menu = event.target;
    if (menu.id !== "historyMenuPopup" || !document.documentElement.hasAttribute("rv-menus")) return;
    function markDays() {
      let previous;
      for (const item of menu.children) {
        const time = item._placesNode?.time;
        if (item.localName !== "menuitem" || item.hidden || !Number.isFinite(time) || time <= 0) {
          item.removeAttribute("rv-day");
          continue;
        }
        const day = dates.format(time/1000);
        if (day !== previous) item.setAttribute("rv-day",day);
        else item.removeAttribute("rv-day");
        previous = day;
      }
    }
    markDays();
    // Places can insert visits after popupshown. Observe only the open menu.
    const visits = new MutationObserver(markDays);
    visits.observe(menu,{childList:true,subtree:true,attributes:true,attributeFilter:["hidden","label"]});
    menu.addEventListener("popuphidden",function hide(e){
      if (e.target !== menu) return;
      visits.disconnect();
      menu.removeEventListener("popuphidden",hide);
    });
  });
  const progress = new WeakMap();
  window.addEventListener("popupshown", event => {
    if (event.target.id !== "downloadsPanel" || !document.documentElement.hasAttribute("rv-menus")) return;
    const list = document.getElementById("downloadsListBox");
    if (!list || progress.has(list)) return;
    const draw = () => {
      for (const row of list.children) {
        const bar = row.querySelector(".downloadProgress");
        const icon = row.querySelector(".downloadTypeIcon");
        if (!icon) continue;
        const percent = Number(bar?.getAttribute("value"));
        if (!bar || row.hasAttribute("verdict") || !(percent>0 && percent<100) ||
            !bar.getClientRects().length || matchMedia("(forced-colors:active)").matches) {

          icon.style.removeProperty("--rv-progress");
          continue;
        }
        icon.style.setProperty("--rv-progress",percent+"%");
      }
    };
    const observer = new MutationObserver(draw);
    observer.observe(list,{subtree:true,childList:true,attributes:true,attributeFilter:["value","hidden","verdict","state"]});
    progress.set(list,observer);
    draw();
    event.target.addEventListener("popuphidden",function hide(e){
      if(e.target!==event.target)return;
      observer.disconnect();progress.delete(list);
      event.target.removeEventListener("popuphidden",hide);
    });
  });
})();
