// SPDX-License-Identifier: MPL-2.0
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'control',f),'utf8').trim();
const js=read('assistant.js');
const verify=vm.runInNewContext('('+js.slice(js.indexOf('function verifyAnswer'),js.indexOf('async function localSession'))+')');
const langs=read('assistant.txt').split(/\r?\n/);
assert.equal(langs.length,20);
for(const line of langs){
  const [lang,title]=line.split('|');
  const source=title+' 125,40 EUR [ID 7384]';
  for(const task of ['summary','explain','ask']){
    assert(verify(source,task,source),lang);
    for(const bad of ['','-125,40 EUR','125,45 EUR','125,40 USD [ID 7384]','125,40 EUR [ID 7385]'])assert(!verify(source,task,bad),lang);
    assert.equal(verify(source,task,'125,40 EUR'),task==='ask');
  }
}
console.log("PASS Beta fact checks in 20 locales");

