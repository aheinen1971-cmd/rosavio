/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. https://mozilla.org/MPL/2.0/ */
import { PrivateBrowsingUtils } from "resource://gre/modules/PrivateBrowsingUtils.sys.mjs";
import { ShortcutUtils } from "resource://gre/modules/ShortcutUtils.sys.mjs";
import { Control, SLOTS, cleanState, executeAction } from "resource:///actors/RosavioActionEngine.sys.mjs";

let pending = Promise.resolve();
const active = new WeakSet();
// Cache presentation data only in normal windows. Revalidate the profile
// and site rule on every command before executing any step.
let menuNames, layout;
const namesFor = state => Object.freeze(state.slots.map(item => item?.name || ""));
function cache(state) {
  menuNames = namesFor(state);
  // No macro steps or destination URLs in the chrome presentation cache.
  if (Control) layout = Object.freeze({
    revision:state.revision, compact:state.settings.compact, accent:state.settings.accent,
    slots:Object.freeze(state.slots.map(item => item && Object.freeze({name:item.name, ...item.options})))
  });
}
function queue(task) {
  const result = pending.then(task);
  pending = result.catch(() => {});
  return result;
}
function allowed(win) {
  if (!win?.gBrowser || win.closed || PrivateBrowsingUtils.isWindowPrivate(win)) {
    throw Error("Quick actions unavailable");
  }
}
function file() {
  return PathUtils.join(PathUtils.profileDir, "rosavio-actions.json");
}
async function read() {
  const path = file();
  if (!await IOUtils.exists(path)) {
    return cleanState({version:1, revision:0, slots:Array(8).fill(null)});
  }
  if ((await IOUtils.stat(path)).size > (Control ? 1024 : 256) * 1024) throw Error("Action file too large");
  return cleanState(await IOUtils.readJSON(path));
}

export class RosavioActionsParent extends JSWindowActorParent {
  static get slotCount() { return SLOTS; }

  static layout(win) {
    allowed(win);
    return queue(async () => {
      if (!layout) cache(await read());
      return layout;
    });
  }

  static names(win) {
    allowed(win);
    return queue(async () => {
      if (!menuNames) cache(await read());
      return menuNames;
    });
  }

  // Called exclusively from browser chrome. No IPC message executes an action.
  static async run(win, index, selection = "", revision = null) {
    allowed(win);
    if (!Number.isInteger(index) || index < 0 || index >= SLOTS || active.has(win)) return;
    const source = win.gBrowser.selectedBrowser;
    const global = source.browsingContext.currentWindowGlobal;
    active.add(win);
    try {
      const state = await queue(read);
      if (revision !== null && revision !== state.revision) return;
      const item = state.slots[index];
      allowed(win);
      if (!item) return;
      await executeAction(item, win, source, global, state.settings, selection);
    } finally {
      win.setTimeout(() => active.delete(win), 800);
    }
  }

  checkWindow(selected) {
    const context = this.browsingContext;
    const browser = context.embedderElement;
    const win = browser?.documentGlobal;
    allowed(win);
    if (context.parent || context.currentWindowGlobal !== this.manager ||
        (this.manager.documentURI?.spec !== "about:rosavio-actions" &&
         !(Control && this.manager.documentURI?.spec === "about:rosavio-control")) ||
        (selected && win.gBrowser.selectedBrowser !== browser)) throw Error("Request denied");
    return win;
  }

  async receiveMessage({name, data}) {
    const win = this.checkWindow(name !== "Actions:Read");
    if (name === "Actions:Keyboard") {
      win.openTrustedLinkIn("about:keyboard", "tab");
      return null;
    }
    if (name === "Actions:Keys") {
      return Array.from({length:SLOTS}, (_, i) => {
        const key = win.document.getElementById("key_rosavioAction" + (i + 1));
        return key && (key.hasAttribute("key") || key.hasAttribute("keycode"))
          ? ShortcutUtils.prettifyShortcut(key) : "";
      });
    }
    if (name === "Actions:Read") return queue(read);
    if (Control && name === "Actions:Preview") return cleanState(data);
    if (name !== "Actions:Save") throw Error("Unknown request");
    const next = cleanState(data);
    return queue(async () => {
      const old = await read();
      this.checkWindow(true);
      if (old.revision !== next.revision || !Number.isSafeInteger(next.revision + 1)) {
        return {conflict:true};
      }
      next.revision++;
      const path = file();
      if (Control && new TextEncoder().encode(JSON.stringify(next)).length > 1024 * 1024) {
        throw Error("Action file too large");
      }
      await IOUtils.writeJSON(path, next, {tmpPath:path + ".tmp", backupFile:path + ".bak"});
      cache(next);
      Services.obs.notifyObservers(null, "rosavio-actions-changed");
      return next;
    });
  }
}
