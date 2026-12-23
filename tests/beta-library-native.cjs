// SPDX-License-Identifier: MPL-2.0
// Development harness: test source overlay in a fresh Beta chrome window, without a package build.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const start=require('../scripts/native-session.cjs');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const locales=Object.keys(JSON.parse(read('scripts/rosavio-pages/rosavio-locales.json')));
const library=read('beta/control/beta-library.js').replaceAll('\r\n','\n')
  .replace('window.addEventListener("load", () => {','const init = () => {')
  .replace('},{once:true});\n})();','}; init();\n})();')
  .replace('Services.locale.appLocaleAsBCP47','testLocale')
  .replace('if (!e.isTrusted) return;','')
  .replace('if(e.isTrusted) show();','show();');
const workspace=read('scripts/rosavio-pages/rosavio-workspace.js');
const preview=workspace.slice(workspace.indexOf(" for (const {at,trail} of history)"),workspace.indexOf(" savedData=structuredClone(event.detail)"));
assert.match(preview,/preview.append/);
const media=read('media/beta-history.js');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'rosavio-beta-library-'));
 const session=await start(process.argv[2],dir,Number(process.argv[3]||39645));
 const server=require('node:http').createServer((req,res)=>{res.setHeader('Content-Type','text/html');res.end('<title>QA</title>')});
 try {
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  for(const locale of locales) {
   const result=await session.script(`
     const testLocale=${JSON.stringify(locale)};
     const check=(ok,msg)=>{if(!ok)throw Error(msg)};
     const prior=document.getElementById('rosavio-beta-library-menu');
     prior?.remove();
     PanelUI.mainView.querySelector('#appMenu-rosavio-beta-library')?.remove();
     ${library.replaceAll('\r\n','\n')}
     const item=document.getElementById('rosavio-beta-library-menu');
     check(item,'missing menu');
     await PanelUI.ensureReady();
     check(PanelUI.mainView.querySelector('#appMenu-rosavio-beta-library')?.getAttribute('label')===item.getAttribute('label'),'hamburger');

     item.doCommand();
     const d=document.getElementById('rosavio-beta-library');
     check(d?.open,'missing dialog');
     check(d.dir===(['ar','he'].includes(testLocale)?'rtl':'ltr'),'direction');
     const main=d.querySelector('div');
     const buttons=()=>[...main.querySelectorAll(':scope > button')];
     check(buttons().length===5,'menu size');
     const first=buttons()[0].textContent;
     buttons()[0].click();
     check(main.querySelector('summary') && !d.querySelector('p[role]').textContent,'timeline '+d.outerHTML.slice(-400));
     buttons()[0].click();
     buttons()[1].click();
     check(main.querySelector('p'),'empty groups');
     buttons()[0].click();
     buttons()[4].click();
     check(main.querySelectorAll('input').length===4,'editor');
     main.querySelector('input').click();
     buttons()[0].click();
     check(buttons().length===4,'hide');
     buttons().at(-1).click();
     buttons().at(-1).click();
     buttons()[0].click();
     check(buttons().length===5 && buttons()[0].textContent===first,'reset');
     d.close();d.remove();item.remove();
     const doc=document.implementation.createHTMLDocument();
     const renderHistory=(document)=>{
       const list=document.createElement('div'),l10n={locale:testLocale},t=x=>x;
       const history=[{at:123456,trail:{name:'Rose',steps:[{quote:'<img>🌹',note:'Note'}],current:0}}];
       ${preview}
       check(list.querySelector('summary')?.textContent.includes('Rose') &&
         list.querySelector('p')?.textContent.includes('▶ 1. <img>🌹 — Note') && !list.querySelector('img'),'preview');
     };
     renderHistory(doc);
     const queue=doc.createElement('main');doc.body.append(queue);
     for(const text of ['Test HLS','direct']){const el=doc.createElement('section');el.textContent=text;queue.append(el)}
     const historyTest=async(document,browser)=>{
       await ${media.slice(media.indexOf('(async'))}
     };
     await historyTest(doc,{windows:{getCurrent:async()=>({incognito:false,id:1})},i18n:{getUILanguage:()=>testLocale},
       runtime:{getBackgroundPage:async()=>({getYouTubeController:()=>({recentNames:()=>['Rose.mp4'],subscribe:()=>()=>{}})})}});
     const q=doc.querySelector('input');
     q.value='hls';q.dispatchEvent(new Event('input'));
     check(!queue.firstChild.hidden&&queue.lastChild.hidden&&doc.querySelector('ul').hidden,'HLS');
     q.value='Rose';q.dispatchEvent(new Event('input'));
     check(doc.querySelector('li')?.textContent.includes('Rose.mp4')&&queue.firstChild.hidden,'YouTube');
     q.value='';q.dispatchEvent(new Event('input'));
     check(!queue.lastChild.hidden,'clear');
     return [first,q.placeholder];`);
   assert.ok(Array.isArray(result),JSON.stringify(result));console.log(locale,...result);
  }
  assert.equal(locales.length,20);
  const proof=await session.script(`
    const testLocale='de';
    const check=(ok,msg)=>{if(!ok)throw Error(msg)};
    const openFixture=path=>gBrowser.addTab('http://127.0.0.1:${server.address().port}/'+path,{
      triggeringPrincipal:Services.scriptSecurityManager.createNullPrincipal({}),inBackground:true});
    const a=openFixture('one'), b=openFixture('two');
    const wait=async test=>{for(let i=0;i<80;i++){if(test())return;await new Promise(r=>setTimeout(r,50))}throw Error('fixture timeout')};
    await wait(()=>a.linkedBrowser.currentURI.spec.endsWith('/one')&&b.linkedBrowser.currentURI.spec.endsWith('/two'));
    ${library}
    const item=document.getElementById('rosavio-beta-library-menu');
    const display=()=>{item.doCommand();return document.getElementById('rosavio-beta-library')};
    let d=display();
    const buttons=()=>[...d.querySelectorAll(':scope > div > button')];
    const error=()=>d.querySelector('[role=status]').textContent;
    buttons()[0].click();
    check(['one','two'].every(path=>[...d.querySelectorAll('details div')].some(row=>row.textContent.endsWith('/'+path))),'eligible tabs '+d.outerHTML.slice(-400));
    for (const field of d.querySelectorAll('details input')) if (!field.parentNode.textContent.includes('127.0.0.1:')) field.click();
    d.querySelector('details button').click();
    check(d.querySelectorAll('details').length===2,'snapshot '+error());
    gBrowser.removeTab(b,{animate:false});
    await wait(()=>!gBrowser.tabs.includes(b));
    const total=gBrowser.tabs.length;
    d.querySelectorAll('details')[1].querySelector('button').click();
    check(!d.open && gBrowser.tabs.length===total+1,'restore '+error());
    d.remove();
    await wait(()=>gBrowser.visibleTabs.some(tab=>tab.linkedBrowser.currentURI.spec.endsWith('/two')));
    d=display();
    buttons()[1].click();
    check(!!d.querySelector('details button'),'group suggestion '+error());
    d.querySelector('details button').click();
    check(a.group?.tabs.length===2,'native group '+error());
    d.remove();
    d=display();
    buttons()[2].click();
    await wait(()=>gBrowser.selectedBrowser.currentURI.spec==='about:processes');
    return 'snapshot / dedup / group / processes';
  `);
  assert.equal(typeof proof,'string',JSON.stringify(proof));console.log(proof);
 } finally {server.close();await session.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
