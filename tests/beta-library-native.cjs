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
const plusWords=Object.fromEntries(read("beta/control/plus.txt").trim().split(/\r?\n/).map(line=>{const [key,...v]=line.split("|");return [key,v];}));
const plus=read('beta/control/beta-plus.js').replace("null /*PLUS_WORDS*/",JSON.stringify(plusWords))
 .replaceAll("Services.locale.appLocaleAsBCP47","testLocale");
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
     ${plus}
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
     check(buttons().length===6,'menu size');
     const tools=()=>[...main.querySelectorAll('.rv-plus > button')];
     check(tools().length===5,'five tools');
     const expected=${JSON.stringify(plusWords[locale])};
     for(const [index,key] of [0,4,9,12,17].entries()){
       check(tools()[index].textContent.includes(expected[key]),'wrong locale');
       tools()[index].click();
       check(main.querySelector('h2')?.textContent===expected[key],'wrong tool');
       if(index===0)check(main.querySelector('input').placeholder===expected[1],'query');
       if(index===1){
         const fields=main.querySelectorAll('select');
         check(fields.length===4,'theme');
         fields[0].value='2';fields[0].dispatchEvent(new Event('change'));
         check(Services.prefs.getIntPref('browser.rosavio.beta.plus.colour')===2,'colour');
         buttons().at(-1).click();
         check(!Services.prefs.prefHasUserValue('browser.rosavio.beta.plus.colour'),'reset');
       }
       if(index===2)check(main.querySelector('select').value==='0','sleep default');
       if(index===3){
         for(let j=0;j<50&&!main.querySelector('strong');j++)await new Promise(r=>setTimeout(r,40));
         check(main.querySelector('strong')?.textContent.includes(expected[13]),'bookmarks '+d.textContent.slice(-130));
       }
       buttons()[0].click();
     }
     const first=buttons()[0].textContent;
     buttons()[0].click();
     check(main.querySelector('h2').textContent===first,'protection');
     buttons()[0].click();
     buttons()[1].click();
     check(main.querySelector('summary') && !d.querySelector('p[role]').textContent,'timeline '+d.outerHTML.slice(-400));
     buttons()[0].click();
     buttons()[2].click();
     check(main.querySelector('p'),'empty groups');
     buttons()[0].click();
     buttons()[5].click();
     check(main.querySelectorAll('input').length===4,'editor');
     main.querySelector('input').click();
     buttons()[0].click();
     check(buttons().length===5,'hide');
     buttons().at(-1).click();
     buttons().at(-1).click();
     buttons()[0].click();
     check(buttons().length===6 && buttons()[0].textContent===first,'reset');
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
     const ask=doc.createElement('label');
     const picker=doc.createElement('input');picker.type='checkbox';picker.id='ask-folder';
     ask.append(picker);doc.body.append(ask);
     const queue=doc.createElement('main');doc.body.append(queue);
     for(const text of ['Test HLS','direct']){const el=doc.createElement('section');el.textContent=text;queue.append(el)}
     const queueAPI={};let chosen;
     const historyTest=async(document,browser)=>{
       const localStorage={getItem:()=>null,setItem(){}};
       function Option(text,value){const opt=document.createElement('option');opt.value=value;opt.textContent=text;return opt;}
       await ${media.slice(media.indexOf('(async'))}
     };
     await historyTest(doc,{windows:{getCurrent:async()=>({incognito:false,id:1})},i18n:{getUILanguage:()=>testLocale},
       runtime:{getBackgroundPage:async()=>({getQueue:async()=>queueAPI,getYouTubeController:()=>({setSortMode:m=>chosen=m,recentNames:()=>['Rose.mp4'],recentCard:()=>null,subscribe:()=>()=>{}})})}});
     const sorting=doc.querySelector('#beta-sort-mode');
     check(sorting.value==='off' && sorting.options[1].textContent===expected[18],'sort');
     sorting.value='site';sorting.dispatchEvent(new Event('change'));
     check(chosen==='site' && queueAPI.rosavioSortMode==='site','linked sort');
     const q=doc.querySelector('input[type=search]');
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
    buttons()[1].click();
    check(['one','two'].every(path=>[...d.querySelectorAll('details div')].some(row=>row.textContent.endsWith('/'+path))),'eligible tabs '+d.outerHTML.slice(-400));
    for (const field of d.querySelectorAll('details input')) if (!field.parentNode.textContent.includes('127.0.0.1:')) field.click();
    d.querySelector('details button').click();
    check(d.querySelectorAll('details').length===3,'snapshot '+error());
    gBrowser.removeTab(b,{animate:false});
    await wait(()=>!gBrowser.tabs.includes(b));
    const total=gBrowser.tabs.length;
    d.querySelectorAll('details')[2].querySelector('button').click();
    check(!d.open && gBrowser.tabs.length===total+1,'restore '+error());
    d.remove();
    await wait(()=>gBrowser.visibleTabs.some(tab=>tab.linkedBrowser.currentURI.spec.endsWith('/two')));
    d=display();
    buttons()[2].click();
    check(!!d.querySelector('details button'),'group suggestion '+error());
    d.querySelector('details button').click();
    check(a.group?.tabs.length===2,'native group '+error());
    d.remove();
    d=display();
    buttons()[3].click();
    await wait(()=>d.querySelector('summary')?.textContent.includes('MiB'));
    buttons()[1].click();
    await wait(()=>gBrowser.selectedBrowser.currentURI.spec==='about:processes');
    return 'snapshot / dedup / group / processes';
  `);
  assert.equal(typeof proof,'string',JSON.stringify(proof));console.log(proof);
 } finally {server.close();await session.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
