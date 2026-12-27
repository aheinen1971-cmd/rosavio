// SPDX-License-Identifier: MPL-2.0
const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const read = file => fs.readFileSync(path.join(__dirname,"control",file),"utf8").replace(/\r\n/g,"\n");
test("Bookmark previews use only a local hostname and clear after closing",()=>{
  const code=read("rosavio-control-host.js");
  const listeners={};
  let privateMode=true,refresh,disconnected=false;
  const document={addEventListener:(type,fn)=>listeners[type]=fn,
    documentElement:{hasAttribute:key=>key==="rv-menus"||privateMode}};
  class MutationObserver {
    constructor(fn){refresh=fn}
    observe(){}
    disconnect(){disconnected=true}
  }
  vm.runInNewContext(code.slice(code.indexOf("// Preview only"),code.indexOf(";(() => {\n  const dates =")),{document,MutationObserver,URL});
  const item=uri=>({localName:"menuitem",_placesNode:{uri},
    setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]}});
  const children=["https://user:pass@example.org/folder?private=1","file:///local","about:config","data:,x","https://"].map(item);
  const target={localName:"menupopup",closest:()=>true,children};
  const hosts=()=>children.map(i=>i["rv-bookmark-host"]).filter(Boolean);
  listeners.popupshown({target});assert.deepEqual(hosts(),[]);
  privateMode=false;listeners.popupshown({target});assert.deepEqual(hosts(),["example.org"]);
  children.push(item("http://example.net:5678/#x"));refresh();
  assert.deepEqual(hosts(),["example.org","example.net"]);
  listeners.popuphidden({target});assert.deepEqual(hosts(),[]);assert(disconnected);
});
test("Answers preserve original text, including markup and RTL, in all locales",()=>{
 const js=read("assistant.js");
 const code=js.slice(js.indexOf("const parts=document.createDocumentFragment()"),js.indexOf("result.replaceChildren(parts);")+"result.replaceChildren(parts);".length);
 const rows=Object.values(JSON.parse(read("changes.json")));assert.equal(rows.length,20);
 for(const [title,body] of rows){
   const text="## "+title+"\n- <img src=x>\n1. "+body+"\n\n"+title;
   let output;
   vm.runInNewContext(code,{document:{createDocumentFragment:()=>[]},answer:{text},
      add(tag,line,parts){assert.equal(tag,"span");const node={line};parts.push(node);return node},
      result:{replaceChildren(nodes){output=nodes}}});
   assert.equal(output.map(n=>n.line).join(""),text);
   assert.equal(output[0].className,"rv-answer-heading");
   assert.equal(output[1].className,"rv-answer-item");
 }
});
