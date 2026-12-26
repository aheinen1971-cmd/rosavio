/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. https://mozilla.org/MPL/2.0/ */

// The packaged control overlay expands legacy profiles to 32 slots.
export const Control = null;
export const SLOTS = Control ? 32 : 8;
const OPEN = new Set(["openTab", "home", "notes"]);
const LAST = new Set(["reader", "speak", "qr"]);
const controls = /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u;

function check(ok) {
  if (!ok) throw Error("Invalid Rosavio action");
}

function fields(item, names) {
  check(item && typeof item === "object" && !Array.isArray(item) &&
    Object.keys(item).length === names.length && names.every(k => Object.hasOwn(item, k)));
}

export function cleanAction(item, legacy = false) {
  fields(item, ["name", "steps"]);
  check(typeof item.name === "string" && item.name.trim() && item.name.length <= 60 &&
    !controls.test(item.name) && item.name.isWellFormed());
  check(Array.isArray(item.steps) && item.steps.length > 0 && item.steps.length <= (Control && !legacy ? 12 : 6));
  const steps = Array.from(item.steps, (step, index) => {
    const action = step?.action;
    fields(step, action === "openTab" ? ["action", "url"] : ["action"]);
    if (action === "openTab") {
      const raw = step.url;
      check(typeof raw === "string" && raw.length <= 2048 && /^https?:\/\/[^/\\\s]/i.test(raw) &&
        !controls.test(raw) && !raw.includes("\\") && raw.isWellFormed());
      const url = new URL(raw);
      check(["https:", "http:"].includes(url.protocol) && !url.username && !url.password &&
        url.href.length <= 2048);
      return {action, url:url.href};
    }
    check(OPEN.has(action) || action === "zoomIn" || action === "zoomOut" ||
      ((LAST.has(action) || (Control && !legacy && ["search", "timer"].includes(action))) && index === item.steps.length - 1));
    return {action};
  });
  return {name:item.name.trim(), steps};
}

export function cleanState(data) {
  if (Control) return Control.state(data, cleanAction);
  fields(data, ["version", "revision", "slots"]);
  check(data.version === 1 && Number.isSafeInteger(data.revision) && data.revision >= 0);
  check(Array.isArray(data.slots) && data.slots.length === SLOTS);
  return {version:1, revision:data.revision,
    slots:Array.from(data.slots, item => item === null ? null : cleanAction(item))};
}

// Capture the original tab once. Never act on a different document after an await.
export async function executeAction(item, win, source, documentGlobal, settings, selection = "") {
  const {steps} = cleanAction(Control ? {name:item.name, steps:item.steps} : item);
  const onPage = steps.some(s => !OPEN.has(s.action) && s.action !== "search");
  const current = () => !win.closed && win.gBrowser.selectedBrowser === source &&
    (!Control || Control.matches(item.options.site, source.currentURI.spec)) &&
    documentGlobal && source.browsingContext?.currentWindowGlobal === documentGlobal;
  check(current());
  if (onPage) {
    check(["https", "http"].includes(source.currentURI.scheme));
    if (steps.at(-1).action === "reader") check(source.isArticle);
    if (steps.at(-1).action === "qr") {
      const url = new URL(source.currentURI.spec);
      check(!url.username && !url.password);
    }
  }
  // Confirm sensitive operations before performing any step of a macro.
  const final = steps.at(-1).action;
  let finish;
  if (Control && (final === "search" || final === "timer")) {
    finish = win.RosavioControlHost.prepare(final, source, settings, selection);
    if (!finish) return;
  }
  const userContextId = source.browsingContext.originAttributes.userContextId;
  for (const [index, step] of steps.entries()) {
    check(current());
    // Focus the last new tab only for pure tab groups.
    const options = {userContextId, inBackground:onPage || index !== steps.length - 1};
    switch (step.action) {
      case "openTab":
        win.openWebLinkIn(step.url, "tab", options);
        break;
      case "home":
        win.openTrustedLinkIn("about:rosavio-home", "tab", options);
        break;
      case "notes":
        win.openTrustedLinkIn("about:rosavio-notes", "tab", options);
        break;
      case "zoomIn":
        await win.FullZoom.enlarge(source);
        break;
      case "zoomOut":
        await win.FullZoom.reduce(source);
        break;
      case "search":
      case "timer":
        finish();
        break;
      case "speak":
      case "reader":
      case "qr":
        await win.RosavioTools.execute(step.action);
        break;
      default:
        throw Error("Unsupported Rosavio action");
    }
  }
}
