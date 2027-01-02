// SPDX-License-Identifier: MPL-2.0
// node beta/control/test-orbit.cjs <repo> <test-copy executable> <temporary profiles> [shard 0..2]
const path=require('path'),fs=require('fs'),assert=require('assert/strict');
const root=path.resolve(process.argv[2]),binary=path.resolve(process.argv[3]),dir=path.resolve(process.argv[4]);
const start=require(root+'/scripts/native-session.cjs');
const languages=require(root+'/scripts/requested-languages.json').locales;
const server=require("http").createServer((req,res)=>{res.setHeader("Content-Type","text/html");res.end('<title>QA '+req.url+'</title><article>Orbit'+req.url+' sample text to compare. <form>SECRET</form></article>')});
(async()=>{
await new Promise(r=>server.listen(0,'127.0.0.1',r));
for(const [i,lang] of languages.entries()){
if(process.argv[5]!==undefined&&i%3!==Number(process.argv[5]))continue;
let s;
try{
s=await start(binary,path.join(dir,lang+Date.now()),39800+i,{testLanguage:lang,orderlyQuit:true});
const ctx=value=>s.command('Marionette:SetContext',{value});
await ctx('chrome');
await require(root+'/scripts/select-test-content.cjs')(s);
await s.command('WebDriver:Navigate',{url:'http://127.0.0.1:'+server.address().port+'/1'});
await ctx('chrome');
const indices=await s.script(`
await gBrowserInit.delayedStartupPromise;await PanelUI.ensureReady();const cases=['2','3'].map(n=>gBrowser.addTab("http://127.0.0.1:${server.address().port}/"+n,{triggeringPrincipal:Services.scriptSecurityManager.getSystemPrincipal()}));
for(let n=0;n<100&&!cases.every(t=>t.label.startsWith("QA /")&&!t.hasAttribute("busy"));n++)await new Promise(r=>setTimeout(r,80));
await PanelUI.show();await new Promise(r=>setTimeout(r,450));
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),id=k=>document.getElementById(k)||PanelUI.mainView.querySelector("#"+k);
for(let n=0;n<50&&!id("rosavio-ai-button");n++)await sleep(100);
id("rosavio-ai-button").doCommand();await sleep(120);
const rate=id("rv-read-rate"),triple=id("rv-compare-three");
if(!triple)return [!!id("rosavio-ai"),typeof window.rvOrbitWords,Services.console.getMessageArray().filter(x=>x instanceof Ci.nsIScriptError).slice(-4).map(x=>[x.errorMessage?.slice(0,100),x.lineNumber])];const ai=[triple.textContent,rate.options.length,rate.value,rate.parentElement.firstChild.textContent];
triple.click();await sleep(100);
const chooser=id("rv-compare-source");
if(!chooser||chooser.hidden)throw Error('Triple selection');
return ['2','3'].map(k=>1+[...chooser.options].findIndex(x=>x.textContent.startsWith('QA /'+k))); `);
assert.ok(Array.isArray(indices)&&indices.length===2&&indices.every(i=>i>1),JSON.stringify(indices));
for(const i of indices){
 const el=await s.command('WebDriver:FindElement',{using:'css selector',value:'#rv-compare-source option:nth-child('+i+')'});
 await s.command('WebDriver:ElementClick',{id:Object.values(el.value||el)[0]});
}
const result=await s.script(`
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),id=k=>document.getElementById(k);
const rate=id("rv-read-rate"),triple=id("rv-compare-three"),ai=[triple.textContent,rate.options.length,rate.value,rate.parentElement.firstChild.textContent];
const input=id("rosavio-ai").querySelector("textarea");
for(let n=0;n<35&&!input.value;n++)await sleep(60);
if(!['1','2','3'].every((k,i)=>input.value.includes('ABC'[i]+':'+String.fromCharCode(10)+'Orbit/'+k))||input.value.includes('SECRET'))throw Error('Unexpected triple text '+input.value.slice(0,120));
id("rosavio-ai").close();await sleep(80);
id("rosavio-beta-library-menu").doCommand();await sleep(120);
const dlg=id("rosavio-beta-library"),menu=id("rv-atelier");
menu.open=true;
const press=async b=>{b.scrollIntoView({block:'center'});await sleep(60);b.click();await sleep(120)};
await press(menu.children[6]);
const select=id("rv-topic-select"),topic=select?.textContent;
await press(select);
if(document.querySelectorAll('#rv-tool-6 input:checked').length<3)throw Error('Select topics');
await press(select);
if(document.querySelectorAll('#rv-tool-6 input:checked').length)throw Error('Clear topics');
dlg.close();await sleep(80);
id("rosavio-beta-library-menu").doCommand();await sleep(100);id("rv-atelier").open=true;
await press(id("rv-atelier").children[8]);
for(let n=0;n<30&&!id("rv-radar");n++)await sleep(100);
const count=id("rv-radar")?.querySelectorAll('meter').length;id("rosavio-beta-library").close();
id("rv-site-open").doCommand();await sleep(250);for(let n=0;n<40&&!id("rv-site-memory").textContent;n++)await sleep(100);
if(!id("rv-site-memory").textContent.includes('MiB'))throw Error('Process memory');
id("rv-site-toggle").doCommand();await sleep(200);
const rail=id("rv-site-rail"),motion=getComputedStyle(rail).animationName;
return [Services.locale.appLocaleAsBCP47,...ai,topic,count,!rail.hidden,motion];`);
if(!Array.isArray(result))console.log(JSON.stringify(result).slice(0,480));const words=fs.readFileSync(root+'/beta/control/orbit.txt','utf8').trim().split(/\r?\n/).find(x=>x.startsWith(lang+'|')).split('|');
assert.deepEqual(result.slice(0,8),[lang,words[6],5,'1',words[5],words[1],3,true]);
await require(root+'/scripts/select-test-content.cjs')(s);
await s.command('WebDriver:Navigate',{url:'about:rosavio-home'});
const home=await s.script(`
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),id=k=>document.getElementById(k);
for(let n=0;n<60&&id("add").disabled;n++)await sleep(100);
for(const key of ['One','Two']){id('link-title').value=key;id('link-url').value='https://example.org/'+key;id('add').click()}
const links=id('links'),len=links.children.length;
links.lastElementChild.querySelector('.rv-place-order button').click();
id('save').click();await sleep(450);id('reload').click();await sleep(350);
return [links.children[len-2].querySelector('a').textContent,links.lastElementChild.querySelector('a').textContent,links.firstElementChild.querySelector('.rv-place-order button').disabled,links.lastElementChild.querySelector('.rv-place-order button:last-child').disabled]`);
assert.deepEqual(home,['Two','One',true,true]);
console.log(lang,'OK',result.at(-1))
}catch(e){console.log(lang,'FAIL',String(e).slice(0,350));process.exitCode=1}
finally{if(s)await s.close()}

}
})().finally(()=>server.close());
