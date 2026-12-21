"use strict";
// Read only the actual package. No runtime injection or preference writes.
const required = ['#home','#sync','#search','#privacy','#passwordsAutofill','#appearance',
  '#downloads','#tabsBrowsing','#accessibility','#languages','#ai','#permissionsData',
  '#experimental','#about','#moreFromMozilla'];
module.exports = async function checkPreferences(session, locale) {
  try {
    // More uses BrowserUtils to omit Relay, notably in the isolated
    // Windows test copy with the DisableAppUpdate enterprise policy.
    await session.command("Marionette:SetContext", {value:"chrome"});
    const showRelay = await session.script(`
      const {BrowserUtils} = ChromeUtils.importESModule("resource://gre/modules/BrowserUtils.sys.mjs");
      return BrowserUtils.shouldShowPromo(BrowserUtils.PromoType.RELAY);
    `);
    if (typeof showRelay !== "boolean") throw Error("Cannot determine Relay visibility " + locale);
    await require("./select-test-content.cjs")(session);
    await session.command("WebDriver:Navigate", {url: "about:preferences#home"});
    const report = await session.script(`
      const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
      async function until(fn, label) {
        for (let i=0; i<80; i++) {
          if (fn()) return;
          await wait(50);
        }
        throw Error(label + " " + location.hash);
      }
      await document.l10n.ready;
      const root = document.documentElement;
      const visible = el => el.getClientRects().length > 0;
      const list = selector => [...document.querySelectorAll(selector)].filter(visible);
      await until(() => list(".rv-fold").length && list("#category-home").length, "Home cards missing");
      if (!Array.from(document.styleSheets).some(sheet => sheet.href === "chrome://browser/content/rosavio-preferences.css"))
        throw Error("No packaged rose stylesheet");
      const pages = list("moz-page-nav-button[id^='category-']").sort((a,b) => Number(b.id==="category-home") - Number(a.id==="category-home"));
      const checked = [];
      for (const nav of pages) {
        const button = nav.shadowRoot.querySelector("button");
        if (nav.id !== "category-home") button.click();
        await until(() => button.hasAttribute("selected") && list("setting-pane").length && !checked.some(row => row.hash === location.hash), nav.id);
        await wait(100);
        const rose = "chrome://branding/content/icon32.png";
        if (["#about","#moreFromMozilla"].includes(location.hash)) {
          await until(() => nav.iconSrc === rose && list("moz-page-header").some(h=>h.iconSrc===rose), "Wrong Rosavio navigation icon");
        }
        if (["#home","#languages","#appearance"].includes(location.hash) &&
            list("moz-fieldset").some(f=>/(?:window-)?firefox[.]svg/.test(f.iconSrc||"")))
          throw Error("Obsolete icon "+location.hash);
        if (nav.id === "category-more-from-mozilla") {
          const [relay] = await document.l10n.formatMessages([{id:"more-from-moz-firefox-relay-card"}]);
          const relayLabel = relay?.attributes?.find(a => a.name === "label")?.value;
          if (!relayLabel?.includes("Firefox Relay") || relayLabel.includes("Rosavio"))
            throw Error("Wrong packaged Relay attribution");
          await until(() => {
            const fields = list("moz-fieldset");
            const card = fields.find(f => f.iconSrc === "chrome://branding/content/icon32.png");
            const labels = fields.map(f => f.label || "");
            return card?.label?.includes("Firefox") && labels.includes(relayLabel) === ${showRelay} &&
              labels.some(l => l.includes("Firefox Enterprise")) && !labels.some(label => label.includes("Rosavio"));
          }, "Wrong More page rose or attribution");
        }
        let folds = 0;
        for (const toggle of list(".rv-fold")) {
          const controls = [...toggle.parentElement.querySelectorAll("setting-control")].filter(visible);
          if (!controls.length) continue;
          if (!toggle.getAttribute("aria-label") || getComputedStyle(toggle).position !== "absolute") throw Error("Unstyled or unlabelled card");
          const values = () => JSON.stringify(controls.map(c => [c.id, c.setting?.value]));
          const before = values();
          toggle.click();
          if (controls.some(visible) || toggle.getAttribute("aria-expanded") !== "false") throw Error("Cannot collapse " + nav.id);
          toggle.click();
          if (!controls.every(visible) || toggle.getAttribute("aria-expanded") !== "true" || before !== values()) throw Error("Cannot restore " + nav.id);
          folds++;
        }
        checked.push({hash: location.hash, folds});
      }
      return {relayVisible:${showRelay}, locale:root.lang, dir:getComputedStyle(root).direction, checked};
    `);
    if (report?.locale !== locale || report.dir !== (["ar","he"].includes(locale) ? "rtl" : "ltr") ||
        !required.every(hash => report.checked.some(row => row.hash === hash)) || report.checked[0].hash !== "#home" || !report.checked[0].folds ||
        !["#privacy","#search","#downloads","#appearance"].every(hash => report.checked.some(row => row.hash === hash && row.folds))) {
      throw Error("Packaged preferences failed " + locale + " " + JSON.stringify(report));
    }
    return {passed:true,...report};
  } finally {
    await session.command("Marionette:SetContext", {value:"chrome"});
  }
};
