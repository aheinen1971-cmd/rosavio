// SPDX-License-Identifier: MPL-2.0
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {measure} from "../beta/control/measure.cjs";

const windows = process.platform === "win32";
const build = "20261222000000";
const supported = windows || process.platform === "linux";

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "rosavio-measure-test-"));
  t.after(() => fs.rmSync(root,{recursive:true,force:true}));
  const binary = path.join(root, windows ? "rosaviobeta.exe" : "rosaviobeta");
  fs.writeFileSync(binary, "");
  fs.mkdirSync(path.join(root,"distribution"));
  const policy = value => fs.writeFileSync(path.join(root,"distribution","policies.json"),
    JSON.stringify({policies:{DisableAppUpdate:value}}));
  policy(true);
  return {binary,policy};
}

test("Beta measurement alternates fresh profiles, drops warmups and closes each session", {skip:!supported}, async t => {
  const {binary} = fixture(t);
  const profiles = [], counts = [];
  let closed = 0;
  const before = process.env.ROSAVIO_UI_EXPECTED_BUILD;
  const report = await measure(binary, build, async (_, dir) => {
    assert.equal(process.env.ROSAVIO_UI_EXPECTED_BUILD, build);
    const data = JSON.parse(fs.readFileSync(path.join(dir,"rosavio-actions.json"),"utf8"));
    const buttons = data.slots.filter(Boolean).length;
    if (buttons) assert.ok(data.slots.every(s => s.options.toolbar && s.steps.length === 12));
    profiles.push(dir);
    counts.push(buttons);
    return {
      async script(code) {
        if (code.includes("memory-reporter-manager")) return profiles.length <= 2 ? 99999 : 1000 + buttons;
        return {name:"RosavioBeta",id:build,channel:windows ? "rosavio-beta" : "rosavio-beta-linux",buttons,slots:32};
      },
      async close() { closed++; }
    };
  });
  assert.equal(closed,12);
  assert.deepEqual(counts,[0,32,32,0,0,32,32,0,0,32,32,0]);
  assert.equal(new Set(profiles).size,12);
  assert.ok(profiles.every(p => !fs.existsSync(p)));
  assert.equal(report.samples.length,10);
  assert.deepEqual(report.medians.map(s => s.parentBytes),[1000,1032]);
  assert.equal(process.env.ROSAVIO_UI_EXPECTED_BUILD,before);
});

test("measurement rejects other channels and unlocked updates", {skip:!supported}, async t => {
  const {binary,policy} = fixture(t);
  let profile, closed = false, started = 0;
  async function open(_,dir) {
    started++;
    profile = dir;
    return {script:async()=>({name:"Rosavio", channel:"rosavio-release", id:build, buttons:0, slots:8}),
      close:async()=>{closed=true;}};
  }
  await assert.rejects(measure(binary, build, open), assert.AssertionError);
  assert.ok(closed && !fs.existsSync(profile));
  policy(false);
  await assert.rejects(measure(binary, build, open), assert.AssertionError);
  assert.equal(started,1);
});
