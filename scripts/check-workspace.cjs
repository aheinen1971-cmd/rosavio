const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const select=require('./select-test-content.cjs');
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function waitForPdfRelease(s,clickAgain,existing=[]){
 for(let attempt=0;attempt<2;attempt++){
  const result=await s.script(`
   const home=gBrowser.tabs.find(t=>t.linkedBrowser.currentURI.spec==='about:rosavio-home');
   if(!home)throw Error('Rosavio home tab was not preserved');
   const before=new Set(${JSON.stringify(existing)});
   const fresh=()=>gBrowser.tabs.filter(t=>t.linkedBrowser && !t.closing && !before.has(t.linkedBrowser.browserId) && t!==home);
   const base='https://github.com/aheinen1971-cmd/pdf-digital/releases/';
   const releases=()=>fresh().filter(t=>t.linkedBrowser.currentURI.spec.startsWith(base));
   const deadline=Date.now()+20000;
   while(Date.now()<deadline){
    const target=releases().find(t=>{
     const url=t.linkedBrowser.currentURI.spec;
     return url.startsWith(base+'tag/v')&&/^[0-9]+(?:[.][0-9]+){1,3}$/.test(url.slice((base+'tag/v').length));
    });
    if(target && releases().length===1){
     const url=target.linkedBrowser.currentURI.spec;
     gBrowser.removeTab(target);
     gBrowser.selectedTab=home;
     return url;
    }
    await new Promise(resolve=>setTimeout(resolve,250));
   }
   const pending=fresh().filter(t=>t.linkedBrowser.currentURI.spec===base+'latest');
   if(${attempt}===0&&releases().length===1&&pending.length===1){
    pending[0].linkedBrowser.reload();
    return 'retry-latest';
   }
   if(${attempt}===0 && fresh().length===0)return 'retry-click';
   if(${attempt}===0 && fresh().length===1 && fresh()[0].linkedBrowser.currentURI.spec==='about:blank')return 'wait-blank';
   const states=fresh().map(t=>{
     const url=t.linkedBrowser.currentURI.spec;
     return url.startsWith(base)?'release-path':url.split(':')[0];
   });
   throw Error('PDF Digital release did not open. Pending redirects: '+pending.length+'; new tabs: '+JSON.stringify(states));
  `);
  if(attempt===0 && (result==='retry-latest'||result==='wait-blank'))continue;
  if(attempt===0 && result==='retry-click' && clickAgain){await clickAgain();continue;}
  if(typeof result!=='string')throw Error(result?.error||'PDF Digital release check failed');
  return result;
 }
}
async function checkWorkspace(s,root,options={}){
 fs.mkdirSync(root,{recursive:true});
 async function wait(script){let r;for(let i=0;i<50;i++){r=await s.script(script);if(r===true)return;await pause(100);}throw Error(JSON.stringify(r));}
 await select(s);await s.command('WebDriver:Navigate',{url:'about:rosavio-notes'});
 await wait("return document.getElementById('notes')?.disabled===false;");
 assert.equal(await s.script("return document.querySelector('.project-tile').getClientRects().length;"),0);
 await s.script(`document.getElementById('notes').value='Rosavio test 🌹 <script>not executable</script>';document.getElementById('notes').dispatchEvent(new Event('input'));document.getElementById('save').click();return true;`);
 await wait("return document.getElementById('save').disabled===false && document.getElementById('status').textContent==='Gespeicherter Stand geladen';");
 await s.command('WebDriver:Refresh');await wait("return document.getElementById('notes')?.disabled===false;");
 assert.equal(await s.script("return document.getElementById('notes').value;"),'Rosavio test 🌹 <script>not executable</script>');
 await s.command('Marionette:SetContext',{value:'chrome'});
 assert.equal(await s.script('return gBrowser.selectedBrowser.contentPrincipal.isSystemPrincipal;'),false);
 await select(s);await s.command('WebDriver:Navigate',{url:'about:rosavio-home'});
 await wait("return document.getElementById('add')?.disabled===false;");
 const pdfTile=await s.script("const a=document.querySelector('.project-tile');return {url:a?.href,visible:!!a?.getClientRects().length};");
 assert.deepEqual(pdfTile,{url:'https://github.com/aheinen1971-cmd/pdf-digital/releases/latest',visible:true});
 await s.command('Marionette:SetContext',{value:'chrome'});
 const existing=await s.script('return gBrowser.tabs.map(t=>t.linkedBrowser.browserId);');
 assert.ok(Array.isArray(existing)&&existing.length>0 && existing.every(Number.isSafeInteger));
 async function clickTile(){
  if(!await s.script('return gBrowser.selectedBrowser.currentURI.spec==="about:rosavio-home" && gBrowser.tabs.length==='+existing.length+';'))return;
  await select(s);
  await s.script("document.querySelector('.project-tile').scrollIntoView({block:'center',behavior:'instant'});return true;");
  await pause(250);
  const tile=await s.command('WebDriver:FindElement',{using:'css selector',value:'.project-tile'});
  const tileElement=(tile.value||tile)['element-6066-11e4-a52e-4f735466cecf'];
  await s.command('WebDriver:ElementClick',{id:tileElement});
  await s.command('Marionette:SetContext',{value:'chrome'});
 }
 await clickTile();
 const pdfDigitalRelease=await waitForPdfRelease(s,clickTile,existing);
 assert.match(pdfDigitalRelease,/^https:\/\/github\.com\/aheinen1971-cmd\/pdf-digital\/releases\/tag\/v[0-9.]+$/);
 await select(s);
 await s.script(`document.getElementById('link-title').value='Example';document.getElementById('link-url').value='https://example.com/';document.getElementById('add').click();document.getElementById('save').click();return true;`);
 await wait("return document.getElementById('save').disabled===false && Array.from(document.querySelectorAll('#links a')).some(a=>a.href==='https://example.com/');");
 const shot=(await s.command('WebDriver:TakeScreenshot',{id:null,highlights:[],full:true})).value;
 fs.writeFileSync(path.join(root,'workspace-home.png'),Buffer.from(shot,'base64'));
 await s.command('Marionette:SetContext',{value:'chrome'});
 const actor=await s.script(`const a=gBrowser.selectedBrowser.browsingContext.currentWindowGlobal.getActor('RosavioWorkspace');return typeof a.receiveMessage;`);assert.equal(actor,'function');
 const guards=await s.script(`const a=gBrowser.selectedBrowser.browsingContext.currentWindowGlobal.getActor('RosavioWorkspace');const current=await a.receiveMessage({name:'RosavioWorkspace:Read'});let badURL=false,conflict=false,unknown=false;
 try{await a.receiveMessage({name:'RosavioWorkspace:Save',data:{...current,links:[{title:'bad',url:'javascript:alert(1)'}]}})}catch{badURL=true}
 try{await a.receiveMessage({name:'RosavioWorkspace:Save',data:{...current,revision:0}})}catch{conflict=true}
 try{await a.receiveMessage({name:'DeleteAnything'})}catch{unknown=true}
 return {badURL,conflict,unknown,notes:current.notes,links:current.links};`);
 assert.equal(guards.badURL,true);assert.equal(guards.conflict,true);assert.equal(guards.unknown,true);
 if(options.runtimeOverlay)await options.runtimeOverlay(s);
 await s.script(`await PanelUI.ensureReady();RosavioTools.refresh();return true;`);
 async function clickTool(id){
  await s.command('Marionette:SetContext',{value:'chrome'});
  await s.script(`RosavioTools.refresh();await PanelUI.show();return true;`);
  await s.command('WebDriver:TakeScreenshot',{id:null,highlights:[],full:false});
  const found=await s.command('WebDriver:FindElement',{using:'css selector',value:'#appMenu-rosavio-'+id});
  const value=found.value||found;await s.command('WebDriver:ElementClick',{id:value['element-6066-11e4-a52e-4f735466cecf']});
 }
 await clickTool('notes');await wait("return gBrowser.selectedBrowser.currentURI.spec==='about:rosavio-notes';");
 await clickTool('home');await wait("return gBrowser.selectedBrowser.currentURI.spec==='about:rosavio-home';");
 const disabled=await s.script(`RosavioTools.refresh();return {qr:PanelUI.mainView.querySelector('#appMenu-rosavio-qr').disabled,reader:PanelUI.mainView.querySelector('#appMenu-rosavio-reader').disabled};`);assert.equal(disabled.qr,true);assert.equal(disabled.reader,true);
 // Native split operation uses real tabs, never iframe embedding or protection overrides.
 await clickTool('split');
 const split=await s.script(`return {count:gBrowser.selectedTab.splitview?.tabs.length,selected:gBrowser.selectedBrowser.currentURI.spec};`);
 assert.equal(split.count,2);
 await clickTool('split');
 const http=require('node:http');
 const article='<html><head><title>Rosavio article test</title></head><body><article><h1>A quiet garden in spring</h1>'+Array.from({length:30},()=>'<p>A quiet garden changes with the seasons. The gardener carefully plants flowers and vegetables in rich soil. Rain and sunshine support their growth. This long article describes the landscape, the birds and the work of caring for plants. Every morning the garden offers something new to discover.</p>').join('')+'</article></body></html>';
 const server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(article);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let qr,reader;
 try{
  const base='http://127.0.0.1:'+server.address().port;
  const url=base+'/article?text='+encodeURIComponent('Rosavio 🌹 Grüße 日本語 '.repeat(8));
  await select(s);await s.command('WebDriver:Navigate',{url});await s.command('Marionette:SetContext',{value:'chrome'});
  await clickTool('split');await select(s);await s.command('WebDriver:Navigate',{url:base+'/second'});await s.command('Marionette:SetContext',{value:'chrome'});
  const both=await s.script(`return gBrowser.selectedTab.splitview.tabs.map(t=>({uri:t.linkedBrowser.currentURI.spec,document:t.linkedBrowser.browsingContext.currentWindowGlobal.documentURI.spec}));`);
  assert.equal(both.length,2);assert.deepEqual(both.map(x=>x.uri).sort(),[url,base+'/second'].sort());assert.ok(both.every(x=>x.uri===x.document));
  const reversed=await s.script('const v=gBrowser.selectedTab.splitview;v.reverseTabs();return v.tabs.map(t=>t.linkedBrowser.currentURI.spec);');
  assert.deepEqual(reversed,both.map(x=>x.uri).reverse());
  const geometry=await s.script("const v=gBrowser.selectedTab.splitview,r=document.querySelector('.split-view-splitter').getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2),width:v.panels[0].getBoundingClientRect().width};");
  await s.command('WebDriver:PerformActions',{actions:[{type:'pointer',id:'split-resize',parameters:{pointerType:'mouse'},actions:[{type:'pointerMove',duration:0,x:geometry.x,y:geometry.y},{type:'pointerDown',button:0},{type:'pointerMove',duration:300,x:geometry.x+70,y:geometry.y},{type:'pointerUp',button:0}]}]});
  await s.command('WebDriver:ReleaseActions');
  const resized=await s.script('return gBrowser.selectedTab.splitview.panels[0].getBoundingClientRect().width;');
  assert.ok(Math.abs(resized-geometry.width)>20,'Native split divider must resize panels');
  split.swapPassed=true;split.resizePassed=true;
  const splitShot=(await s.command('WebDriver:TakeScreenshot',{id:null,highlights:[],full:false})).value;fs.writeFileSync(path.join(root,'workspace-split.png'),Buffer.from(splitShot,'base64'));
  await clickTool('split');await select(s);await s.command('WebDriver:Navigate',{url});await s.command('Marionette:SetContext',{value:'chrome'});
  await wait('return gBrowser.selectedBrowser.isArticle===true;');
  await clickTool('qr');
  await wait(`const d=gBrowser.getTabDialogBox(gBrowser.selectedBrowser)._tabDialogManager._dialogs[0];return !!d?._frame?.contentDocument?.getElementById('qrcode-image')?.src?.startsWith('data:image/png;base64,');`);
  qr=await s.script(`const d=gBrowser.getTabDialogBox(gBrowser.selectedBrowser)._tabDialogManager._dialogs[0];const doc=d._frame.contentDocument;return {url:doc.getElementById('qrcode-url').textContent,image:doc.getElementById('qrcode-image').src};`);
  assert.equal(qr.url,url);assert.ok(qr.image.startsWith('data:image/png;base64,'));
  fs.writeFileSync(path.join(root,'workspace-qr.png'),Buffer.from(qr.image.split(',')[1],'base64'));qr={dialogImage:true,url:qr.url};
  await s.script(`gBrowser.getTabDialogBox(gBrowser.selectedBrowser)._tabDialogManager.abortDialogs();return true;`);
  await clickTool('reader');
  await wait("return gBrowser.selectedBrowser.currentURI.spec.startsWith('about:reader?');");
  reader=await require('./check-reader-preferences.cjs')(s);
  await clickTool('reader');
  await wait(`return gBrowser.selectedBrowser.currentURI.spec===${JSON.stringify(url)};`);
 }finally{await new Promise(r=>server.close(r));}
 const privateCheck=await s.script(`const pw=OpenBrowserWindow({private:true});try{await new Promise(resolve=>pw.addEventListener('load',resolve,{once:true}));if(!pw.delayedStartupPromise)throw Error("Private startup promise unavailable");await pw.delayedStartupPromise;const privateTab=pw.gBrowser.addTrustedTab('about:rosavio-notes');pw.gBrowser.selectedTab=privateTab;const b=privateTab.linkedBrowser;for(let i=0;i<100;i++){if(b.browsingContext.currentWindowGlobal?.documentURI.spec==='about:rosavio-notes')break;await new Promise(r=>setTimeout(r,100));}if(b.browsingContext.currentWindowGlobal?.documentURI.spec!=='about:rosavio-notes')throw Error('Private test page did not load: '+JSON.stringify({uri:b.currentURI.spec,global:b.browsingContext.currentWindowGlobal?.documentURI.spec,tabs:pw.gBrowser.tabs.map(t=>t.linkedBrowser.currentURI.spec)}));const a=b.browsingContext.currentWindowGlobal.getActor('RosavioWorkspace');try{await a.receiveMessage({name:'RosavioWorkspace:Read'});return false;}catch(e){return String(e).includes('private windows');}}finally{pw.close();}`);
 assert.equal(privateCheck,true);
 const readingPlaces=await require('./check-reading-places.cjs')(s);
 const report={passed:true,pdfDigitalRelease,readingPlaces,runtimeOverlayOnly:!!options.runtimeOverlay,notesReloadPreserved:true,shortcutSaved:true,noSystemPrincipal:true,guards,nativeMenuClicksAllFive:true,nativeSplitTwoLoadedPages:true,splitControls:split,unsupportedReaderDisabled:true,privatePersistenceBlocked:true,qr,readerEnterAndExit:reader,updateRestartTested:false};
 fs.writeFileSync(path.join(root,'report.json'),JSON.stringify(report,null,2));return report;
}
module.exports=checkWorkspace;
if(require.main===module){let session;const start=require('./native-session.cjs');const root=path.resolve(process.argv[3]);(async()=>{try{session=await start(path.resolve(process.argv[2]),path.join(root,'isolated-profile'),2921);await checkWorkspace(session,root);}finally{if(session)await session.close();}})().catch(e=>{console.error(e);process.exitCode=1});}
