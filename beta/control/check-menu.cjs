// SPDX-License-Identifier: MPL-2.0
const fs=require("node:fs"), vm=require("node:vm"), assert=require("node:assert/strict");
const host=fs.readFileSync(process.argv[2],"utf8");
const source=host.slice(host.indexOf(';window.addEventListener("load", () => {\n  const words = {')).split('}, {once:true});')[0]+'}, {once:true});';
const beta=source.includes("function monitor(");
assert.equal(beta,fs.existsSync(__dirname+"/watch.txt"));
async function test(lang,priv){
  const nodes={}, timers=new Set();
  function node(id){
    const attrs={}, listeners={};
    const obj={setAttribute(k,v){attrs[k]=v},getAttribute:k=>attrs[k],removeAttribute(k){delete attrs[k]},
      hasAttribute:k=>k in attrs,addEventListener(k,f){listeners[k]=f},removeEventListener(){},
      click(){listeners.command({isTrusted:true})},append(n){if(n.id)nodes[n.id]=n},replaceChildren(){},
      hidePopup(){},openPopup(){},isConnected:true};
    return nodes[id]=obj;
  }
  const doc={readyState:"complete",location:{protocol:"https:"},get defaultView(){throw Error("Page crypto must not handle the fingerprint")},
    querySelector:()=>null,body:{innerText:"Sample",querySelector:()=>null}};
  const actor=beta?vm.runInNewContext(fs.readFileSync(__dirname+"/RosavioPlusChild.sys.mjs","utf8").replace("export class","class")+
    "\nObject.assign(new RosavioPlusChild(),{document:doc,browsingContext:{}})",{JSWindowActorChild:class{},doc,TextEncoder,crypto:require("node:crypto").webcrypto}):null;
  const page={osPid:42,getActor:()=>({sendQuery:name=>actor.receiveMessage({name})})};
  const browser={currentURI:{scheme:"https",spec:"https://example.org/",equals:()=>true},browsingContext:{currentWindowGlobal:page}};
  const tab=node("tab");tab.linkedBrowser=browser;
  const ctx={ChromeUtils:{requestProcInfo:async()=>({children:[{pid:42,memory:2097152}]})},Services:{locale:{appLocaleAsBCP47:lang}},PrivateBrowsingUtils:{isWindowPrivate:()=>priv},
    window:{rvOrbitWords:["","","RAM"],addEventListener(k,f){if(k==="load")f()}},document:{getElementById:k=>nodes[k]||node(k),createXULElement:()=>node(""),documentElement:node("root")},
    gBrowser:{selectedBrowser:browser,tabContainer:node("tabs"),getTabForBrowser:()=>tab,visibleTabs:[tab],addProgressListener(l){ctx.listener=l}},
    setInterval(f){timers.add(f);return f},clearInterval(f){timers.delete(f)},requestAnimationFrame:()=>1};
  vm.runInNewContext(source,ctx);
  const control=id=>nodes["rv-site-"+id];
  control("open").click();
  const labels=fs.readFileSync(__dirname+"/site.txt","utf8").split(/\r?\n/).find(x=>x.startsWith(lang+"|")).split("|");
  await Promise.resolve();
  if(beta)assert.equal(control("memory").hidden,priv);
  assert.equal(control("permissions").getAttribute("label"),labels[2]);
  assert.equal(control("toggle").getAttribute("label"),labels[9]);
  control("toggle").click();assert.equal(control("rail").hidden,false);
  control("close").click();assert.equal(control("rail").hidden,true);
  if(!beta||priv){assert(!control("watch"));return}
  control("watch").click();
  assert.equal(timers.size,1);
  const poll=[...timers][0];
  for(let i=0; i<100 && control("open").getAttribute("label")!=="◷"; i++)
    await new Promise(resolve=>setTimeout(resolve,5));
  assert.equal(control("open").getAttribute("label"),"◷");
  await poll();
  assert(!tab.hasAttribute("rv-watch-changed"));
  doc.body.innerText="Changed";
  await poll();
  assert(tab.hasAttribute("rv-watch-changed"));
  control("open").click();control("watch").click();
  assert.equal(timers.size,0);assert(!tab.hasAttribute("rv-watch-changed"));
  control("open").click();control("watch").click();
  browser.currentURI.spec+="next";ctx.listener.onLocationChange();
  assert.equal(timers.size,0);assert(!tab.hasAttribute("rv-watch-changed"));
}
(async()=>{
  const langs=require("../../scripts/requested-languages.json").locales;
  assert.equal(langs.length,20);
  for(const lang of langs)for(const priv of [true,false])await test(lang,priv);
  console.log("PASS site menu 20 languages, normal and private",beta?"with observer":"stable");
})().catch(e=>{console.error(e);process.exitCode=1});
