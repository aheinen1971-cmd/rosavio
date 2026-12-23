// MPL-2.0. Check the actual archive with a disposable installation and profile.
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const start = require("./native-session.cjs");
const actions = require("./check-quick-actions.cjs");
const languages = require("./requested-languages.json").locales;
const [binary, root, url] = process.argv.slice(2);
(async () => {
  const b = await start(binary, path.join(root, "profile"), 2864);
  try {
    const r = await b.script(`
      await document.l10n.ready;
      return {name:Services.appinfo.name, vendor:Services.appinfo.vendor, version:Services.appinfo.version,
        buildID:Services.appinfo.appBuildID, os:Services.appinfo.OS, abi:Services.appinfo.XPCOMABI,
        locale:Services.locale.appLocaleAsBCP47, locales:Services.locale.availableLocales,
        root:Services.dirsvc.get("UAppData",Ci.nsIFile).path, updateURL:Services.appinfo.updateURL,
        channel:Services.prefs.getDefaultBranch("").getCharPref("app.update.channel"),
        translation:Services.prefs.getBoolPref("browser.translations.enable",false), sync:Services.prefs.getBoolPref("identity.fxaccounts.enabled"),
        signatureVerificationDisabled:Services.prefs.getBoolPref("app.update.MARSignatureVerificationDisabled", false)};
    `);
    assert.equal(r.name, "RosavioBeta");
    assert.equal(r.vendor, "RosavioBeta");
    assert.equal(r.os, "Linux");
    assert.match(r.abi, /^x86_64/);
    assert.match(r.root, /\/\.?rosaviobeta(?:\/rosaviobeta)?\/?$/i);
    assert.equal(r.updateURL, url);
    assert.equal(r.channel, "rosavio-beta-linux");
    assert.equal(r.translation, true);
    assert.equal(r.sync, false);
    assert.equal(r.signatureVerificationDisabled, false);
    assert.equal(r.locale, "de");
    assert.equal(languages.length, 20);
    for (const lang of languages) assert.ok(r.locales.includes(lang), lang);
    const quickActions = await actions(b, "de", 32);
    fs.writeFileSync(path.join(root,"report.json"), JSON.stringify({...r,quickActions,passed:true}));
  } finally { await b.close(); }
  const {measure} = require("../beta/control/measure.cjs");
  const stats = await measure(binary, process.env.ROSAVIO_UI_EXPECTED_BUILD);
  console.log("Linux Beta control center measurements", JSON.stringify(stats));
  if (process.env.GITHUB_STEP_SUMMARY) {
    const rows = stats.medians.map(({count, readyMs, parentBytes}) =>
      `| ${count} | ${Math.round(readyMs)} | ${(parentBytes / 1048576).toFixed(1)} |`);
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, [
      "### Linux-Beta · Schaltzentrum",
      "Mediane aus fünf Teststarts pro Belegung, einschließlich Verbindung zur Teststeuerung.",
      "", "| Belegte Plätze | Bereit (ms) | Hauptprozess nach 2 s (MiB) |",
      "| --- | --- | --- |", ...rows, ""
    ].join("\n"));
  }
})().catch(err => {console.error(err); process.exitCode = 1;});
