"use strict";
const copy = require("./settings-copy.json");
const languages = Object.keys(require("./rosavio-pages/rosavio-workspace-locales.json"));


async function inspect(c) {
  const prefs = new Localization(["browser/preferences/preferences.ftl",
    "browser/firefoxView.ftl","browser/newtab/onboarding.ftl",
    "browser/preferences/fxaPairDevice.ftl","browser/protections.ftl",
    "devtools/client/aboutdebugging.ftl","branding/brand.ftl","toolkit/branding/brandings.ftl"]);
  const specs = [
    ["browser-language-heading","description",c.language],
    ["browser-language-fallback-label","description",c.fallback],
    ["newsletter-settings-heading","label",c.newsletter],
    ["newsletter-settings-heading","description",c.newsletterInfo],
    ["support-share-ideas","label","Mozilla Connect"],
    ["preferences-privacy-relay-available","label",c.relay],
    ["account-placeholder2","description",c.sync],
    ["addressbar-header-firefox-suggest-2","description",c.suggestions],
    ["addressbar-locbar-suggest-sponsored-option-2","description",c.sponsored],
    ["preferences-ai-controls-description",null,c.ai],
    ["nimbus-rollouts","label",c.remote],
    ["data-collection","label",c.data],
    ["data-collection","description",c.dataInfo],
    ["data-collection-health-report","label",c.health],
    ["data-collection-health-report","description",c.healthInfo],
    ["data-collection-health-report-telemetry-disabled","message",c.disabled],
    ["data-collection-run-studies","label",c.studies],
    ["data-collection-run-studies","description",c.studiesInfo],
    ["data-collection-studies-link","label",c.viewStudies],
    ["data-collection-usage-ping","label",c.usage],
    ["data-collection-usage-ping","description",c.usageInfo],
    ["data-collection-backlogged-crash-reports","description",c.crash],
    ["hnt-card-mobile-primary-button2",null,c.mobile],
    ["firefoxview-syncedtabs-adddevice-description-2",null,c.devices+' · <a data-l10n-name="url">'+c.connect+'</a>'],
    ["fxa-qrcode-pair-step1"],["mobile-app-links"],["about-debugging-setup-usb-step-enable-debug-firefox2"]
  ];
  if (["en-US","pl"].includes(Services.locale.appLocaleAsBCP47)) {
    specs.push(["settings-pane-labs-title2",null,"Rosavio Labs"],
      ["related-settings-home-link","label",Services.locale.appLocaleAsBCP47==="pl"
        ? "Dostosuj stronę startową Rosavio" : "Customize Rosavio Home"]);
  }
  const msgs = await prefs.formatMessages(specs.map(([id]) => ({id})));
  for (const [i,[id,attr,expected]] of specs.entries()) {
    const m = msgs[i];
    const value = attr ? m?.attributes?.find(a=>a.name===attr)?.value : m?.value;
    if (!value || (expected ? value !== expected : (!/Firefox|Firefoks/.test(value) || value.includes("Rosavio"))))
      throw Error("Wrong packaged settings text: "+id+" "+(attr||""));
  }
  return specs.length;
}

module.exports = async function(session,locale) {
  const c = {...copy[locale],language:copy[locale].language.replace("%",languages.length)};
  const result = await session.script("return await ("+inspect.toString()+")("+JSON.stringify(c)+");");
  if (typeof result !== "number") throw Error(locale+" "+JSON.stringify(result));
  return result;
};
