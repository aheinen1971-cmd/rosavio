// SPDX-License-Identifier: MPL-2.0
// Pure schema shared by profile reads, preview, export restoration and execution.
const providers = {
  DuckDuckGo: "https://duckduckgo.com/?q=",
  Bing: "https://www.bing.com/search?q=",
  Google: "https://www.google.com/search?q=",
  Wikipedia: "https://de.wikipedia.org/wiki/Spezial:Suche?search=",
};
const icons = ["★", "●", "♥", "✿", "☀", "⌂", "♫", "✉", "⚙", "↻", "⌕", "✓"];
const gestures = ["", "left", "right", "up", "down"];
function check(ok) {
  if (!ok) throw Error("Invalid control settings");
}
function shape(obj, defaults) {
  check(obj && typeof obj === "object" && !Array.isArray(obj) &&
    Object.keys(obj).length === Object.keys(defaults).length);
  for (const [key, value] of Object.entries(defaults)) {
    check(Object.hasOwn(obj, key) && typeof obj[key] === typeof value);
  }
}
function defaults() {
  return {compact:false, accent:"blue", engines:["DuckDuckGo", "Wikipedia"], interval:300};
}
function options() {
  return {toolbar:false, menu:false, icon:"★", gesture:"", site:""};
}
function settings(raw) {
  shape(raw, defaults());
  check(["blue","teal","violet"].includes(raw.accent));
  check([60, 300, 900, 1800].includes(raw.interval));
  check(Array.isArray(raw.engines) && raw.engines.length >= 2 && raw.engines.length <= 4);
  const engines = Array.from(raw.engines);
  check(new Set(engines).size === engines.length &&
    engines.every(e => typeof e === "string" && Object.hasOwn(providers, e)));
  return {compact:raw.compact, accent:raw.accent, interval:raw.interval, engines};
}
function presentation(raw) {
  shape(raw, options());
  check(icons.includes(raw.icon) && gestures.includes(raw.gesture));
  let site = raw.site;
  if (site) {
    check(site.length <= 512 && /^https:\/\/[^/\\\s?#@]+\/?$/i.test(site));
    const u = new URL(site);
    check(!u.username && !u.password && u.origin.length <= 512);
    site = u.origin;
  }
  return {...raw, site};
}
function state(data, cleanAction) {
  const legacy = data.version === 1;
  shape(data, legacy ? {version:1, revision:0, slots:[]} :
    {version:2, revision:0, slots:[], settings:{}});
  check((legacy || data.version === 2) && Number.isSafeInteger(data.revision) && data.revision >= 0);
  check(Array.isArray(data.slots) && data.slots.length === (legacy ? 8 : 32));
  const used = new Set();
  const slots = Array.from(data.slots, item => {
    if (item === null) return null;
    if (legacy) return {...cleanAction(item, true), options:options()};
    shape(item, {name:"", steps:[], options:{}});
    const opts = presentation(item.options);
    if (opts.gesture) {
      check(!used.has(opts.gesture));
      used.add(opts.gesture);
    }
    return {...cleanAction({name:item.name, steps:item.steps}), options:opts};
  });
  while (slots.length < 32) slots.push(null);
  return {version:2, revision:data.revision, slots,
    settings:legacy ? defaults() : settings(data.settings)};
}
function matches(site, url) {
  if (!site) return true;
  try {
    const u = new URL(url);
    return u.protocol === "https:" && !u.username && !u.password && u.origin === site;
  } catch { return false; }
}
function search(engines, query) {
  settings({...defaults(), engines});
  check(typeof query === "string" && query.trim() && query.length <= 512 && query.isWellFormed());
  return engines.map(name => providers[name] + encodeURIComponent(query.trim()));
}
function direction(dx, dy) {
  const x = Math.abs(dx), y = Math.abs(dy);
  if (Math.max(x,y) < 60 || Math.max(x,y) < 2 * Math.min(x,y)) return "";
  return x > y ? dx < 0 ? "left" : "right" : dy < 0 ? "up" : "down";
}
export const Control = Object.freeze({state, matches, search, direction});
