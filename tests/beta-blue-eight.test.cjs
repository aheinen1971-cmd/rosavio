// SPDX-License-Identifier: MPL-2.0
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const read = file => fs.readFileSync(path.join(__dirname,"../beta/control",file),"utf8");
const code = read("rosavio-control-host.js");
const start = code.lastIndexOf(";(() => {",code.indexOf("const dates = new Intl.DateTimeFormat"));
const labels = JSON.parse(read("home-search.js").match(/const labels = (.+);/)[1]);
const copies = JSON.parse(read("assistant.js").match(/const copies = (.+);/)[1]);
for (const locale of require("../scripts/requested-languages.json").locales) {
  test("Beta history and labels "+locale,()=>{
    assert(labels[locale].trim());
    assert.equal(copies[locale].length,2);
    assert(copies[locale].every(x=>x.trim()));
    const listeners = [];
    let update, hide, disconnected = false;
    const window = {addEventListener:(name,fn)=>listeners.push(fn)};
    const document = {documentElement:{hasAttribute:()=>true}};
    class MutationObserver {
      constructor(fn){update=fn}
      observe(){}
      disconnect(){disconnected=true}
    }
    vm.runInNewContext(code.slice(start),{Services:{locale:{appLocaleAsBCP47:locale}},document,window,MutationObserver});
    const visit = d=>({localName:"menuitem",_placesNode:{time:new Date(2026,11,d,12).getTime()*1000},
      setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]}});
    const first=visit(25), second=visit(25), older=visit(24);
    const menu={id:"historyMenuPopup",children:[first,second,older],
      addEventListener(name,fn){hide=fn},removeEventListener(){}};
    listeners.forEach(fn=>fn({target:menu}));
    assert(first["rv-day"] && older["rv-day"]);
    assert.notEqual(first["rv-day"],older["rv-day"]);
    assert(!second["rv-day"]);
    const added=visit(25);
    menu.children.unshift(added);update();
    assert(added["rv-day"]&&!first["rv-day"]);
    added.hidden=true;update();
    assert(first["rv-day"]&&!added["rv-day"]);
    hide({target:menu});assert(disconnected);
  });
}
