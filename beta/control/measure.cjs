// SPDX-License-Identifier: MPL-2.0
// Manual QA on an isolated runner. Never reuse an installed user's profile.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const {performance} = require("node:perf_hooks");
const start = require("../../scripts/native-session.cjs");

function profile(count) {
  const state = {version:1, revision:1, slots:Array(8).fill(null)};
  if (count === 32) {
    state.version = 2;
    state.settings = {compact:false, accent:"blue", engines:["DuckDuckGo","Wikipedia"], interval:300};
    state.slots = Array.from({length:32}, (_, i) => ({
      name:"QA " + (i + 1),
      options:{toolbar:true, menu:true, icon:"★", gesture:"", site:""},
      steps:Array.from({length:12}, () => ({action:"notes"}))
    }));
  }
  return state;
}

function median(samples) {
  const sorted = [...samples].sort((a,b) => a-b);
  assert.ok(sorted.length && sorted.every(x => Number.isFinite(x) && x > 0));
  return sorted[Math.floor(sorted.length / 2)];
}

async function measure(binary, build, open = start) {
  assert.ok(["win32", "linux"].includes(process.platform));
  const win = process.platform === "win32";
  const channel = win ? "rosavio-beta" : "rosavio-beta-linux";
  assert.match(build, /^\d{14}$/);
  binary = fs.realpathSync(binary);
  assert.equal(path.basename(binary), win ? "rosaviobeta.exe" : "rosaviobeta");
  const policy = path.join(path.dirname(binary), "distribution", "policies.json");
  assert.equal(JSON.parse(fs.readFileSync(policy, "utf8")).policies.DisableAppUpdate, true);
  const previous = process.env.ROSAVIO_UI_EXPECTED_BUILD;
  const samples = [];
  process.env.ROSAVIO_UI_EXPECTED_BUILD = build;
  try {
    // One warmup pair, then five paired samples in alternating order.
    for (let pair = 0; pair <= 5; pair++) {
      for (const count of pair % 2 ? [32,0] : [0,32]) {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), "rosavio-beta-qa-"));
        let session;
        try {
          fs.writeFileSync(path.join(dir, "rosavio-actions.json"), JSON.stringify(profile(count)));
          const t = performance.now();
          session = await open(binary, dir, 2876, {testLanguage:"de"});
          const info = await session.script(`
            await gBrowserInit.delayedStartupPromise;
            const bar = document.getElementById("rosavio-control-bar");
            if (!bar || !window.RosavioControlHost) throw Error("Missing Beta controls");
            for (let i=0; i<100 && bar.querySelectorAll("toolbarbutton[aria-label]").length !== ${count}; i++) {
              await new Promise(resolve => window.setTimeout(resolve, 50));
            }
            return {name:Services.appinfo.name, id:Services.appinfo.appBuildID,
              channel:Services.prefs.getDefaultBranch("").getCharPref("app.update.channel"),
              buttons:bar.querySelectorAll("toolbarbutton[aria-label]").length,
              slots:document.querySelectorAll("#rosavio-actions-menu menuitem[key]").length};
          `);
          const readyMs = performance.now() - t;
          assert.deepEqual(info, {name:"RosavioBeta", id:build, channel, buttons:count, slots:32});
          const parentBytes = await session.script(`
            await new Promise(resolve => window.setTimeout(resolve, 2000));
            return Cc["@mozilla.org/memory-reporter-manager;1"]
              .getService(Ci.nsIMemoryReporterManager).resident;
          `);
          assert.ok(Number.isSafeInteger(parentBytes) && parentBytes > 0);
          if (pair) samples.push({pair, count, readyMs, parentBytes});
        } finally {
          try { if (session) await session.close(); }
          finally { fs.rmSync(dir, {recursive:true, force:true, maxRetries:3}); }
        }
      }
    }
  } finally {
    if (previous === undefined) delete process.env.ROSAVIO_UI_EXPECTED_BUILD;
    else process.env.ROSAVIO_UI_EXPECTED_BUILD = previous;
  }
  return {build, channel, samples, medians:[0,32].map(count => {
    const rows = samples.filter(row => row.count === count);
    return {count, readyMs:median(rows.map(r => r.readyMs)), parentBytes:median(rows.map(r => r.parentBytes))};
  })};
}

module.exports = {measure, profile};
if (require.main === module) {
  measure(process.argv[2], process.argv[3]).then(report => console.log(JSON.stringify(report, null, 2)))
    .catch(error => { console.error(error); process.exitCode = 1; });
}
