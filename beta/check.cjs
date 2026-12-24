// MPL-2.0. Only run on the disposable hosted Windows machine.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const {setTimeout: delay} = require("node:timers/promises");
const start = require("../scripts/native-session.cjs");
const actions = require("../scripts/check-quick-actions.cjs");
require("node:child_process").execFileSync(process.execPath, ["--test", path.join(__dirname, "../tests/beta-plus.test.cjs")], {stdio:"inherit"});
const state = require("D:/rv/build-state.json");
const languages = require("../scripts/requested-languages.json").locales;
const install = path.join(process.env.LOCALAPPDATA, "Programs", "Rosavio Beta");
const binary = path.join(install, "rosaviobeta.exe");
const policy = path.join(install, "distribution", "policies.json");
const feed = "https://raw.githubusercontent.com/aheinen1971-cmd/rosavio/rosavio-beta-feed/rosavio-beta-win64.xml";

async function identity(session, id) {
  const app = await session.script(`
    await document.l10n.ready;
    return {
      name: Services.appinfo.name, vendor: Services.appinfo.vendor, id: Services.appinfo.appBuildID,
      url: Services.appinfo.updateURL, locale: Services.locale.appLocaleAsBCP47,
      locales: Services.locale.availableLocales,
      channel: Services.prefs.getDefaultBranch("").getCharPref("app.update.channel"),
      root: Services.dirsvc.get("UAppData", Ci.nsIFile).path,
      updates: Services.dirsvc.get("UpdRootD", Ci.nsIFile).path,
      sync: Services.prefs.getBoolPref("identity.fxaccounts.enabled")
    };`);
  assert.equal(app.name, "RosavioBeta", JSON.stringify(app));
  assert.equal(app.vendor, "RosavioBeta");
  assert.equal(app.id, id);
  assert.equal(app.channel, "rosavio-beta");
  assert.equal(app.url, feed);
  assert.equal(app.sync, false);
  assert.equal(app.locale, "de");
  assert.equal(path.normalize(app.root).toLowerCase(),
    path.join(process.env.APPDATA, "RosavioBeta", "RosavioBeta").toLowerCase());
  for (const locale of languages) assert.ok(app.locales.includes(locale), locale);
  return app;
}

async function test() {
  assert.equal(process.env.GITHUB_REF, "refs/heads/beta/windows");
  assert.ok(!fs.existsSync(path.join(install, "rosavio.exe")));
  assert.ok(!fs.existsSync(policy));
  fs.mkdirSync(path.dirname(policy), {recursive:true});
  // The installer under test is disposable. Never modify the distribution archive.
  fs.writeFileSync(policy, JSON.stringify({policies:{DisableAppUpdate:true}}));
  process.env.ROSAVIO_UI_EXPECTED_BUILD = state.buildID;
  let session;
  try {
    session = await start(binary, "D:/rv/qa-beta");
    await identity(session, state.buildID);
    await actions(session, "de", 32);
    await session.close();
    session = null;
    require("node:child_process").execFileSync(process.execPath,
      ["beta/control/package-locales.cjs",binary,"D:/rv/qa-beta-five-locales"],{stdio:"inherit"});
    const {measure} = require("./control/measure.cjs");
    const report = await measure(binary, state.buildID);
    console.log("Windows Beta control center measurements", JSON.stringify(report));
    if (process.env.GITHUB_STEP_SUMMARY) {
      const rows = report.medians.map(({count, readyMs, parentBytes}) =>
        `| ${count} | ${Math.round(readyMs)} | ${(parentBytes / 1048576).toFixed(1)} |`);
      fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, [
        "### Windows-Beta · Schaltzentrum",
        "Mediane aus fünf Teststarts pro Belegung, einschließlich Verbindung zur Teststeuerung.",
        "",
        "| Belegte Plätze | Bereit (ms) | Hauptprozess nach 2 s (MiB) |",
        "| --- | --- | --- |", ...rows, ""
      ].join("\n"));
    }
  } finally {
    if (session) await session.close();
    fs.unlinkSync(policy);
  }
  console.log("Verified installed Beta identity, profile root, 20 locales and quick actions.");
}

async function upgrade() {
  assert.equal(process.env.GITHUB_REF, "refs/heads/beta/windows");
  const metadata = require("D:/rv/previous.json");
  const profile = "D:/rv/qa-update";
  const mar = "D:/rv/beta-out/rosavio-beta-win64.mar";
  const server = http.createServer((req, res) => {
    if (req.url === "/beta.mar") {
      res.writeHead(200, {"Content-Length": fs.statSync(mar).size});
      return fs.createReadStream(mar).pipe(res);
    }
    if (req.url.split("?")[0] !== "/update.xml") return res.writeHead(404).end();
    res.writeHead(200, {"Content-Type":"text/xml"});
    res.end(fs.readFileSync("D:/rv/beta-out/rosavio-beta-win64.xml", "utf8")
      .replace(/URL="https:[^"]+"/, 'URL="http://127.0.0.1:8877/beta.mar"'));
  });
  await new Promise((resolve,reject) => server.once("error",reject).listen(8877,"127.0.0.1",resolve));
  let session;
  try {
    fs.mkdirSync(path.dirname(policy),{recursive:true});
    fs.writeFileSync(policy,JSON.stringify({policies:{
      AppUpdateURL:"http://127.0.0.1:8877/update.xml", AppAutoUpdate:true
    }}),{flag:"wx"});
    session = await start(binary, profile);
    const before = await identity(session, metadata.id);
    assert.equal(await session.script(`
      Services.prefs.setStringPref("rosavio.beta.qa", "preserved");
      Services.prefs.savePrefFile(null);
      Services.ww.openWindow(null, "chrome://browser/content/aboutDialog.xhtml", "BetaUpdateTest", "chrome,dialog=no", null);
      return true;`), true);
    const file = path.join(before.updates, "updates/0/update.status");
    let ready = false;
    for (let n=0; n<300; ++n) {
      const status = fs.existsSync(file) ? fs.readFileSync(file, "utf8").trim() : "";
      if (status.startsWith("failed")) throw Error(status);
      if (["pending","applied","pending-service","applied-service"].includes(status)) {
        ready = true;
        break;
      }
      await delay(1000);
    }
    assert.ok(ready, "Native Beta update timed out");
    await session.close();
    session = null;
    await delay(1500);
    session = await start(binary, profile);
    await identity(session, state.buildID);
    assert.equal(await session.script('return Services.prefs.getStringPref("rosavio.beta.qa");'), "preserved");
    await require("./check-ublock.cjs")(session, before.locale || "de");
    await require("./blocker-health.cjs").run(session);
    console.log("Native update from previous Beta and restart passed.");
  } finally {
    if (session) await session.close();
    server.close();
  }
}

(process.argv[2] === "--upgrade" ? upgrade() : test()).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
