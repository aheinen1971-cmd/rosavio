// SPDX-License-Identifier: MPL-2.0
// Imported on demand only by the browser chrome. No web-facing command API.
const pref = "rosavio.beta.tools.";
const safeSteps = new Set(["home","notes","zoomIn","zoomOut","openTab"]);
const limit = 1024 * 1024;
function check(condition) {
  if (!condition) throw Error("Invalid Rosavio tool data");
}
function plain(s, n) {
  check(typeof s === "string" && s.trim() && s.length <= n && s.isWellFormed() &&
    !/[\x00-\x08\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/u.test(s));
  return s.trim();
}
export function web(s) {
  check(typeof s === "string" && s.length <= 2048 && /^https?:\/\/[^/\\\s]/i.test(s) &&
    !/[\\\s\x00-\x1f]/u.test(s));
  const u = new URL(s);
  check(!u.username && !u.password && u.href.length <= 2048);
  return u.href;
}
export function clean(raw, engine) {
  check(raw?.version === 1 && Number.isSafeInteger(raw.rev) && raw.rev >= 0);
  const list = (items, max, map) => {
    check(Array.isArray(items) && items.length <= max);
    return Array.from(items, map);
  };
  return {
    version:1, rev:raw.rev,
    basket:list(raw.basket, 100, item => {
      check(["link","image","text"].includes(item.kind));
      return {kind:item.kind, value:item.kind === "text" ? plain(item.value, 4096) : web(item.value)};
    }),
    spaces:list(raw.spaces, 12, item => {
      const urls = list(item.urls, 20, web);
      check(urls.length);
      return {name:plain(item.name,60), urls};
    }),
    macros:list(raw.macros, 32, item => {
      const action = engine.cleanAction(item);
      check(action.steps.length <= 12 && action.steps.every(s => safeSteps.has(s.action)));
      return action;
    })
  };
}
let pending = Promise.resolve();
export function repository(io, file, engine) {
  async function read() {
    if (!await io.exists(file)) return {version:1,rev:0,basket:[],spaces:[],macros:[]};
    check((await io.stat(file)).size <= limit);
    return clean(await io.readJSON(file), engine);
  }
  function save(data, allowed) {
    const next = clean({...data, rev:data.rev + 1}, engine);
    const task = pending.then(async () => {
      check((await read()).rev === data.rev && allowed());
      check(new TextEncoder().encode(JSON.stringify(next)).length <= limit);
      await io.writeJSON(file, next, {tmpPath:file + ".tmp", mode:"overwrite"});
      return next;
    });
    pending = task.catch(() => {});
    return task;
  }
  return {read,save};
}

const container = b => b?.browsingContext?.originAttributes?.userContextId;
export function canSleep(tab, selected, watched) {
  return tab !== selected && tab !== watched && !tab.closing && !tab.pinned && !tab.selected &&
    !tab.multiselected && !tab.splitView && !tab.linkedBrowser?.audioMuted &&
    !tab.linkedBrowser?.hasBeforeUnload && !tab.linkedBrowser?.browsingContext?.hasActiveMediaSession &&
    ["pending","busy","soundplaying","sharing","activemedia-blocked","pictureinpicture","attention","muted"]
      .every(attr => !tab.hasAttribute(attr));
}

// Single active watch per normal window. Never follow a navigation to another URL.
export function watcher(win, enabled, notify) {
  let job;
  function stop() {
    if (!job) return;
    win.clearTimeout(job.timer);
    win.gBrowser.tabContainer.removeEventListener("TabClose", closed);
    job = null;
  }
  function closed(event) { if (event.target === job?.tab) stop(); }
  function valid(j) {
    return job === j && !win.closed && enabled() && !j.tab.closing &&
      j.tab.linkedBrowser === j.browser && j.browser.currentURI.spec === j.url &&
      !j.tab.hasAttribute("pending");
  }
  async function tick(j) {
    if (job !== j) return;
    if (!valid(j)) { stop(); return; }
    try {
      const global = j.browser.browsingContext.currentWindowGlobal;
      const hash = await global.getActor("RosavioWatch").sendQuery("Watch:Digest");
      if (job !== j) return;
      if (!valid(j)) { stop(); return; }
      if (global !== j.browser.browsingContext.currentWindowGlobal ||
          typeof hash !== "string" || !/^[a-f0-9]{64}$/.test(hash)) throw Error();
      const different = j.hash && j.hash !== hash;
      j.hash = hash;
      j.failed = false;
      if (different) {
        j.changed = true;
        notify(j);
      }
    } catch { j.failed = true; }
    if (job === j) j.timer = win.setTimeout(() => tick(j), 60000);
  }
  function start(tab) {
    const browser = tab.linkedBrowser, url = web(browser.currentURI.spec);
    check(enabled() && url.startsWith("https://") && tab === win.gBrowser.selectedTab);
    stop();
    job = {tab,browser,url,id:container(browser)};
    win.gBrowser.tabContainer.addEventListener("TabClose", closed);
    return tick(job);
  }
  return {start, stop, get current() { return job; }};
}

export function createTools(win, de, {engine, actions, blocked, prefs, prompt}) {
  const doc = win.document, gb = win.gBrowser;
  const t = (a,b) => de ? a : b;
  const title = t("Rosavio · Werkzeuge","Rosavio · Tools");
  const names = {
    commands:t("Befehlszentrale","Commands"), basket:t("Rosenkorb","Rose basket"),
    sleep:t("Tab-Schlafmodus","Sleep tabs"), spaces:t("Arbeitsbereiche","Workspaces"),
    macros:t("Makro-Rekorder","Macro recorder"), watch:t("Webseiten-Wächter","Page watch"),
    settings:t("Einstellungen","Settings")
  };
  const enabled = key => key === "settings" || prefs.getBoolPref(pref + key, true);
  const watch = watcher(win, () => !blocked() && enabled("watch"), job => {
    const box = gb.getNotificationBox(job.browser);
    if (!box.getNotificationWithValue("rosavio-watch")) {
      box.appendNotification("rosavio-watch", {
        label:t("Seiteninhalt geändert · ","Page content changed · ") + new URL(job.url).hostname,
        priority:box.PRIORITY_INFO_MEDIUM
      }).catch(() => {});
    }
  });
  let recording = null, dialog, panel, info, source, global, userContextId, seq = 0;
  let section = "commands";
  function prefsChanged() {
    if (!enabled("watch")) watch.stop();
    if (!enabled("macros")) recording = null;
    if (dialog?.open) render("settings");
  }
  prefs.addObserver(pref, prefsChanged);
  win.addEventListener("unload", () => {
    prefs.removeObserver(pref, prefsChanged);
    watch.stop();
    recording = null;
  }, {once:true});
  const current = () => !blocked() && gb.selectedBrowser === source &&
    source.browsingContext?.currentWindowGlobal === global && container(source) === userContextId;
  const active = token => token === seq && dialog?.open && current() && enabled(section);
  function node(parent, tag, text = "", cls = "") {
    const el = doc.createElementNS("http://www.w3.org/1999/xhtml", tag);
    if (text) el.textContent = text;
    if (cls) el.className = cls;
    parent.append(el);
    return el;
  }
  function error() {
    const message = t("Aktion nicht möglich. Prüfe Eingabe und Grenzen oder öffne die Werkzeuge erneut.",
      "Action unavailable. Check your input and limits or reopen the tools.");
    if (dialog?.open) info.textContent = message;
    else if (!blocked()) prompt.alert(win,title,message);
  }
  function button(parent, label, fn, cls) {
    const b = node(parent, "button", label, cls);
    b.type = "button";
    const token = seq;
    b.addEventListener("click", async e => {
      if (!e.isTrusted || !b.isConnected || b.disabled) return;
      if (fn !== close && !active(token)) { error(); return; }
      b.disabled = true;
      try { await fn(); } catch { error(); }
      finally { b.disabled = false; }
    });
    return b;
  }
  function input(parent, label, max, tag="input") {
    const el = node(parent,tag);
    el.setAttribute("aria-label",label);
    el.placeholder = label;
    el.maxLength = max;
    el.autocomplete = "off";
    return el;
  }
  function row(parent, text) {
    const r = node(parent,"div","","rt-row");
    if (text) node(r,"span",text);
    return r;
  }
  const say = s => { info.textContent = s; };
  const close = () => dialog.close();
  const confirm = message => prompt.confirm(win, title, message) && current() && dialog.open;
  const steps = {
    home:t("Startseite","Home"), notes:t("Notizen","Notes"),
    zoomIn:t("Vergrößern","Zoom in"), zoomOut:t("Verkleinern","Zoom out"),
    openTab:t("Aktuelle Adresse","Current address")
  };
  const describe = step => step.action === "openTab" ? step.url : steps[step.action];
  function execute(item) {
    const action = engine.cleanAction(item);
    check(current());
    const browser = source, page = global;
    close();
    return engine.executeAction({...action, options:{site:""}}, win, browser, page, {}, "");
  }
  async function commands(token) {
    if (recording) {
      node(panel,"p",t("Aufnahme läuft · Startseite, Notizen und Zoom werden aufgezeichnet.",
        "Recording · Home, Notes and Zoom are captured."));
      button(panel,t("Zur Aufnahme","Review recording"),() => render("macros"));
    }
    const q = input(panel,t("Befehl oder Schnellaktion suchen","Search commands and quick actions"),80);
    q.type = "search";
    q.focus();
    const list = node(panel,"div");
    const options = Object.keys(steps).filter(k => k !== "openTab").map(action =>
      [steps[action], async () => {
        const rec = recording;
        if (rec) check(rec.steps.length < 12 && rec.id === userContextId);
        await execute({name:steps[action],steps:[{action}]});
        if (rec && recording === rec && rec.steps.length < 12) rec.steps.push({action});
      }]);
    options.push([t("Schaltzentrum öffnen","Open control center"), () => {
      close();
      win.openTrustedLinkIn("about:rosavio-control","tab",{userContextId});
    }]);
    function filter() {
      list.replaceChildren();
      for (const [label,run] of options) {
        if (label.toLocaleLowerCase().includes(q.value.trim().toLocaleLowerCase())) {
          button(list,label,run,"rt-command");
        }
      }
      if (!list.childElementCount) node(list,"p",t("Keine Treffer","No matches"));
    }
    q.addEventListener("input",filter);
    q.addEventListener("keydown",event => {
      if (!event.isTrusted || event.isComposing || event.key !== "Enter" || !active(token)) return;
      const matches = list.querySelectorAll("button");
      if (matches.length) { event.preventDefault(); matches[0].focus(); }
    });
    filter();
    const layout = await actions.layout(win);
    if (!active(token)) return;
    layout.slots.forEach((slot,index) => {
      if (!slot || !engine.Control.matches(slot.site,source.currentURI.spec)) return;
      options.push([slot.icon + "  " + slot.name, () => {
        close();
        return actions.run(win,index,"",layout.revision);
      }]);
    });
    filter();
  }
  function pages() {
    return Array.from(gb.tabs).filter(tab => !tab.closing && !tab.hidden &&
      container(tab.linkedBrowser) === userContextId).flatMap(tab => {
        try { return [{tab, url:web(tab.linkedBrowser.currentURI.spec)}]; }
        catch { return []; }
      });
  }
  function sleep() {
    node(panel,"p",t("Wähle einen Hintergrundtab zum Entladen. Ungespeicherte Eingaben können verloren gehen.",
      "Choose a background tab to unload. Unsaved input may be lost."));
    let count = 0;
    for (const {tab,url} of pages()) {
      if (!canSleep(tab,gb.selectedTab,watch.current?.tab)) continue;
      const r = row(panel,tab.label + " · " + new URL(url).hostname);
      button(r,t("Schlafen legen","Unload"), () => {
        if (!confirm(t("Tab entladen? Nicht gespeicherte Eingaben können verloren gehen.",
          "Unload tab? Unsaved input may be lost.") + "\n" + url)) return;
        check(Array.from(gb.tabs).includes(tab) && tab.linkedBrowser.currentURI.spec === url &&
          canSleep(tab,gb.selectedTab,watch.current?.tab) && gb.discardBrowser(tab,{renderDiscarded:true}));
        render("sleep");
      });
      count++;
    }
    if (!count) say(t("Keine geeigneten Hintergrundtabs.","No eligible background tabs."));
  }
  async function collection(key, token) {
    const store = repository(IOUtils, PathUtils.join(PathUtils.profileDir,
      "rosavio-tools-" + userContextId + ".json"), engine);
    const data = await store.read();
    if (!active(token)) return;
    const items = data[key];
    async function save(next) {
      await store.save({...data,[key]:next}, () => active(token));
      if (active(token)) render(key);
    }
    const add = item => save([item,...items]);
    const field = () => input(panel,t("Name","Name"),60);
    if (key === "basket") {
      node(panel,"p",t("Bis zu 100 Einträge. Bilder werden als Link gespeichert.",
        "Up to 100 items. Images are saved as links."));
      const value = input(panel,t("Text, Link oder Bildadresse","Text, link or image address"),4096,"textarea");
      const r = row(panel);
      button(r,t("Aktuelle Seite","Current page"), () => { value.value = web(source.currentURI.spec); });
      for (const [kind,label] of [["text",t("Text","Text")],["link","Link"],["image",t("Bildlink","Image link")]]) {
        button(r,"+ " + label, () => add({kind,value:value.value}));
      }
    } else if (key === "spaces") {
      const urls = pages().map(p => p.url);
      node(panel,"p",t("Web-Tabs im aktuellen Container speichern. Maximal 12 Gruppen mit jeweils 20 Adressen.",
        "Save web tabs in this container. Up to 12 groups of 20 addresses."));
      const name = field();
      button(panel,t("Tabs speichern","Save tabs") + " (" + urls.length + ")", () => {
        check(urls.length > 0 && urls.length <= 20);
        if (confirm(t("Diese Adressen lokal speichern?","Save these addresses locally?") + "\n" + urls.join("\n"))) {
          return add({name:name.value,urls});
        }
      },"rt-primary");
    } else {
      node(panel,"p",t("Wähle Schritte hier oder nutze Startseite, Notizen und Zoom in der Befehlszentrale. Keine Tastatureingaben. Bis zu 32 Makros.",
        "Choose steps here or use Home, Notes and Zoom in Commands. No keystrokes. Up to 32 macros."));
      if (!recording) {
        button(panel,t("Aufnahme starten","Start recording"), () => {
          recording = {id:userContextId,steps:[]};
          render(key);
        },"rt-primary");
      } else {
        const rec = recording;
        check(rec.id === userContextId);
        const name = field();
        name.value = rec.name || "";
        name.addEventListener("input",() => { rec.name = name.value; });
        const r = row(panel);
        for (const [action,label] of Object.entries(steps)) {
          button(r,label,() => {
            check(rec.steps.length < 12);
            const step = {action};
            if (action === "openTab") step.url = web(source.currentURI.spec);
            rec.steps.push(step);
            render(key);
          }).disabled = rec.steps.length >= 12;
        }
        node(panel,"p",rec.steps.length + "/12 · " + rec.steps.map(describe).join(" → "));
        const end = row(panel);
        button(end,t("Zurück","Undo"),() => { rec.steps.pop(); render(key); });
        button(end,t("Verwerfen","Discard"),() => { recording = null; render(key); });
        button(end,t("Aufnahme speichern","Save recording"),async () => {
          const item = engine.cleanAction({name:name.value,steps:rec.steps});
          await store.save({...data,macros:[item,...items]}, () => active(token));
          if (recording === rec) recording = null;
          if (active(token)) render(key);
        },"rt-primary");
      }
    }
    items.forEach((item,index) => {
      const r = row(panel, key === "basket" ? item.value : item.name);
      if (key === "basket" && item.kind === "text") {
        button(r,t("Kopieren","Copy"), () => {
          Cc["@mozilla.org/widget/clipboardhelper;1"].getService(Ci.nsIClipboardHelper).copyString(item.value);
          say(t("Kopiert.","Copied."));
        });
      } else if (key === "macros") {
        button(r,t("Abspielen","Play"), () => {
          if (confirm(item.steps.map(describe).join("\n"))) return execute(item);
        });
      } else {
        const urls = key === "spaces" ? item.urls : [item.value];
        button(r,t("Öffnen","Open") + (key === "spaces" ? " (" + urls.length + ")" : ""), () => {
          if (!confirm(urls.join("\n"))) return;
          const browser = source, page = global, id = userContextId;
          close();
          for (const [i,url] of urls.entries()) {
            check(!blocked() && gb.selectedBrowser === browser &&
              browser.browsingContext?.currentWindowGlobal === page && container(browser) === id);
            win.openWebLinkIn(web(url),"tab",{userContextId:id,inBackground:i !== urls.length - 1});
          }
        });
      }
      button(r,t("Löschen","Delete"), () => {
        if (confirm(t("Eintrag löschen?","Delete item?"))) return save(items.filter((_,i) => i !== index));
      });
    });
    say(t("Lokal im Beta-Profil gespeichert · unverschlüsselt","Stored locally in the Beta profile · unencrypted"));
  }
  async function watchPanel(token) {
    node(panel,"p",t("Ein geöffneter HTTPS-Tab pro Fenster. Der Wächter vergleicht minütlich den Text, auch nach einem Neuladen. Er ruft keine Seiten ab.",
      "One open HTTPS tab per window. Compares text every minute, including after reload. No network requests."));
    const job = watch.current;
    if (job) {
      if (job.id !== userContextId) {
        say(t("Der Wächter läuft in einem anderen Container.","Watch is active in another container."));
        return;
      }
      node(panel,"p",job.url);
      say(job.failed ? t("Kein Text verfügbar.","No text available.") : job.changed ?
        t("Änderung erkannt.","Change detected.") : t("Überwachung aktiv.","Watching."));
      button(panel,t("Überwachung beenden","Stop watching"),() => { watch.stop(); render("watch"); });
    } else {
      button(panel,t("Diesen Tab beobachten","Watch this tab"),async () => {
        await watch.start(gb.selectedTab);
        if (active(token)) render("watch");
      },"rt-primary");
    }
  }
  function render(key) {
    section = enabled(key) ? key : "settings";
    const token = ++seq;
    dialog.replaceChildren();
    const head = row(dialog, recording ? title + t(" · Aufnahme"," · Recording") : title);
    button(head,t("Schließen","Close"),close);
    const nav = node(dialog,"nav");
    for (const [id,label] of Object.entries(names)) {
      if (enabled(id)) button(nav,label,() => render(id)).setAttribute("aria-pressed",String(section === id));
    }
    panel = node(dialog,"section");
    node(panel,"h2",names[section]);
    info = node(dialog,"footer");
    info.setAttribute("role","status");
    if (section === "settings") {
      for (const [id,label] of Object.entries(names)) {
        if (id === "settings") continue;
        const r = row(panel,label);
        button(r,enabled(id) ? t("An","On") : t("Aus","Off"),
          () => prefs.setBoolPref(pref + id,!enabled(id))).setAttribute("aria-pressed",String(enabled(id)));
      }
    } else if (section === "commands") commands(token).catch(error);
    else if (section === "sleep") sleep();
    else if (section === "watch") watchPanel(token).catch(error);
    else collection(section,token).catch(error);
    if (section !== "commands") nav.querySelector('[aria-pressed="true"]').focus();
  }
  function open() {
    if (blocked() || dialog?.open) return;
    source = gb.selectedBrowser;
    global = source.browsingContext.currentWindowGlobal;
    userContextId = container(source);
    check(Number.isSafeInteger(userContextId) && userContextId >= 0 && global);
    if (recording && recording.id !== userContextId) recording = null;
    dialog = node(doc.body,"dialog","","rosavio-tools");
    dialog.setAttribute("aria-label",title);
    const opened = dialog;
    dialog.addEventListener("close",() => {
      opened.remove();
      if (dialog === opened) { seq++; dialog = panel = info = source = global = null; }
    },{once:true});
    dialog.showModal();
    render(enabled("commands") ? "commands" : "settings");
  }
  return {open};
}
