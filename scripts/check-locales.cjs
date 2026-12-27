const fs=require('fs'),path=require('path');const start=require('./native-session.cjs');
const binary=path.resolve(process.argv[2]);const root=path.resolve(process.argv[3]||'locale-check');
const expected={"de": "Über Rosavio", "en-US": "About Rosavio", "fr": "À propos de Rosavio", "es-ES": "Acerca de Rosavio", "nl": "Over Rosavio", "it": null, "pt-PT": null, "pl": null, "cs": null, "da": null, "sv-SE": null, "nb-NO": null, "fi": null, "tr": null, "uk": null, "el": null, "ja": null, "ko": null, "ar": null, "he": null};
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

async function verifyLocale(locale, label, profile) {
 let session;
 try {
  session = await start(binary, profile, 2859, {orderlyQuit:true});
  const available = await session.script(`Services.locale.requestedLocales=[${JSON.stringify(locale)}];Services.prefs.savePrefFile(null);return Services.locale.availableLocales;`);
  if (!Array.isArray(available) || !Object.keys(expected).every(code => available.includes(code))) {
   throw Error('Missing packaged languages: ' + JSON.stringify(available));
  }
  const first=session;
  session=null;
  await require('./finish-locale.cjs')(first, profile);
  await pause(600);
  session = await start(binary, profile, 2859, {orderlyQuit:true});
  const result = await session.script("await document.l10n.ready;return {name:Services.appinfo.name,locale:Services.locale.appLocaleAsBCP47,about:document.getElementById('aboutName').getAttribute('label'),available:Services.locale.availableLocales};");
  if (result.name !== 'Rosavio' || result.locale !== locale ||
      (label ? result.about !== label : (!result.about || !result.about.includes('Rosavio') || result.about === 'About Rosavio'))) {
   throw Error('Language verification failed for ' + locale + ': ' + JSON.stringify(result));
  }
  const panelTexts = await session.script(`
    const ids = ['header','body','link-text'].map(key => ({id:'rosavio-protections-panel-' + key}));
    return await document.l10n.formatValues(ids);
  `);
  if (!Array.isArray(panelTexts) || panelTexts.length !== 3 ||
      panelTexts.some(text => !text?.trim() || text.startsWith('rosavio-protections-panel-'))) {
    throw Error('Missing local protection panel text in ' + locale);
  }
  result.protectionPanelTexts = panelTexts;
  result.startup = await require('./check-startup.cjs')(session, locale);
  result.settingsTexts = await require('./check-settings-copy.cjs')(session, locale);
  result.classicMenus = await require('./check-classic-menus.cjs')(session, locale);
  if (process.env.ROSAVIO_CHECK_ABOUT === '1') {
   result.aboutPackage = await require('./check-about-package.cjs')(session, locale);
  }
  if (process.argv.includes('--rosavio-pages') || process.env.ROSAVIO_CHECK_ABOUT === '1') {
   result.rosavioPages = await require('./check-page-locales.cjs')(session, locale, path.join(root, 'pages'));
  }
  if (process.argv.includes('--workspace')) {
   result.workspace = await require('./check-workspace-locales.cjs')(session, locale);
   result.quickActions = await require('./check-quick-actions.cjs')(session, locale, 32);
   await require('../stable/check-ublock.cjs')(session,locale);
   result.downloadErrorActions = await require('./check-media-error-locales.cjs')(session, locale);
  }
  result.preferences = await require('./check-preferences-package.cjs')(session, locale);
  result.settingsModes = await require("./check-settings-modes.cjs")(session);
  if (process.argv.includes('--workspace')) {
   result.stableCenter = await require('../stable/control/qualify.cjs')(session, locale);
  }
  return result;
 } finally {
  if (session) await require('./finish-locale.cjs')(session, profile);
 }
}

function transientWindowsProcessFailure(error, profile) {
 const log = path.join(profile, 'browser.log');
 return process.platform === 'win32' &&
  (String(error).includes('Browsing context has been discarded') ||
   String(error).includes('Automation command timed out')) &&
  fs.existsSync(log) &&
  fs.readFileSync(log, 'utf8').includes('SpawnTarget (Error:-2147024809)');
}

(async () => {
 const reports = [];
 for (const [locale, label] of Object.entries(expected)) {
  console.log('Checking native locale: ' + locale);
  const profile = path.join(root, locale);
  let firstFailure;
  try {
   let result;
   try {
    result = await verifyLocale(locale, label, profile);
   } catch (error) {
    if (!transientWindowsProcessFailure(error, profile)) throw error;
    firstFailure = String(error);
    console.warn('Windows could not start a browser child process. Retesting the full locale with a fresh profile: ' + locale);
    await pause(2500);
    result = await verifyLocale(locale, label, profile + '-retry');
   }
   if (firstFailure) result.firstAttempt = firstFailure;
   const logfile = path.join(firstFailure ? profile + '-retry' : profile, 'browser.log');
   if (fs.existsSync(logfile)) {
    const log = fs.readFileSync(logfile, 'utf8');
    if (/protectionsPanel\.ftl: Attempt to override an existing message: "(?:cfr|rosavio)-protections-panel-/.test(log)) {
     throw Error('Duplicate protection panel translation in ' + locale);
    }
    if (process.platform === 'win32' && /shell_windows::(?:taskbar::shortcut\] Error matching shortcut|limited_access_features\] Error generating feature token)/.test(log)) {
     throw Error('Unexpected shell registration probe in isolated Windows test for ' + locale);
    }
   }
   reports.push(result);
  } catch (error) {
   fs.mkdirSync(root, {recursive:true});
   fs.writeFileSync(path.join(root, 'failure.json'), JSON.stringify({
    passed:false, locale, completedLocales:reports.map(item => item.locale), firstFailure,
    error:String(error), stack:error.stack,
   }, null, 2));
   throw error;
  }
 }
 fs.writeFileSync(path.join(root, 'report.json'), JSON.stringify({passed:true,languages:reports}, null, 2));
 console.log('All twenty native Rosavio languages passed');
})().catch(error => { console.error(error); process.exitCode = 1; });
