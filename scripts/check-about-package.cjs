const assert = require("node:assert/strict");
const strings = require("./about-strings.json");

// Read the installed chrome resources without making twenty additional update requests.
module.exports = async function checkAbout(session, locale) {
  const [file, slogan, title] = strings[locale.split("-")[0]];
  const info = await session.script(`
    const read = async name => (await window.fetch("chrome://browser/content/aboutDialog." + name)).text();
    const [js, css, markup] = await Promise.all(["js","css","xhtml"].map(read));
    const tuple = JSON.stringify(${JSON.stringify([file,slogan,title])});
    const start = js.indexOf("const strings = {", js.indexOf("/* Rosavio About */"));
    const end = js.indexOf("};", start) + 1;
    const translations = JSON.parse(js.slice(start + "const strings = ".length, end));
    const lang = Services.locale.appLocaleAsBCP47.split("-")[0];
    return {
      localized: JSON.stringify(translations[lang]) === tuple,
      controls: ["checkForUpdatesButton","downloadAndInstallButton","updateButton","version","updateDeck"]
        .every(id => markup.includes('id="' + id + '"')),
      actions: ["checkForUpdates()", "startDownload()", "buttonRestartAfterDownload()", "#rosavio-news"]
        .every(action => js.includes(action)),
      progress: js.includes("rosavio-meter") && css.includes("rvhub-bloom.webp") && css.includes("#rosavio-transfer") && js.includes("rosavio-transfer"),
      build: Services.appinfo.appBuildID
    };
  `);
  assert(info?.localized && info.controls && info.actions && info.progress,
    "About package " + locale + ": " + JSON.stringify(info));
  return info;
};
