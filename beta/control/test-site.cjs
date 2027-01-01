// SPDX-License-Identifier: MPL-2.0
// Usage: node beta/control/test-site.cjs <beta executable> <temporary profiles directory>
const fs=require('fs'),p=require('path'),assert=require('node:assert/strict');
const win=process.platform==='win32',src=p.resolve(__dirname,'../..');
const root=p.resolve(process.argv[3]);
const {locales}=require(src+'/scripts/requested-languages.json');
(async()=>{
 const errors=[];
 for(const [i,lang] of locales.entries()){
 let s;
 try{
 s=await require(src+'/scripts/native-session.cjs')(p.resolve(process.argv[2]),p.join(root,'lang-'+lang+'-'+Date.now()),(win?36200:36300)+i,{testLanguage:lang,orderlyQuit:true});
 await s.command('Marionette:SetContext',{value:'chrome'});
 const locale=await s.script('return Services.locale.appLocaleAsBCP47');
 assert.equal(locale,lang);
  const r=await s.script(`
 const get=id=>document.getElementById("rv-site-"+id);
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const check=(v,k)=>{if(!v)throw Error(k)};
 const click=async id=>{check(get(id),id);get(id).doCommand();await wait(230);for(let n=0;n<20&&get("panel").state==="showing";n++)await wait(50)};
 check(get("open")?.getBoundingClientRect().width,"anchor");
 await click("open");
 check(get("panel").state==="open","open panel "+get("panel").state);
 check(!get("permissions"),"internal site");
 await click("toggle");
 check(!get("rail").hidden && get("tabs").children.length,"rail");
 await click("side");
 check(get("rail").parentNode.firstElementChild===get("rail"),"side");
 await click("close");
 check(get("rail").hidden,"closed");
 const tab=gBrowser.addTrustedTab("http://127.0.0.1:1/");
 gBrowser.selectedTab=tab;
 await wait(500);
 await click("open");
 check(get("body").textContent.includes("127.0.0.1 × 1"),"host");const text=get("body").textContent;
 check(get("permissions")&&get("protection")&&!text.includes("—"),"diag "+text);
 await click("protection");
 const protectionId=gProtectionsHandler.trustPanelEnabledPref?"trustpanel-popup":"protections-popup";
 for(let i=0;i<50 && document.getElementById(protectionId)?.state!=="open";i++)await wait(60);
 check(document.getElementById(protectionId)?.state==="open","protection popup");
 document.getElementById(gProtectionsHandler.trustPanelEnabledPref?"trustpanel-popup":"protections-popup").hidePopup();
 await wait(250);
 await click("open");
 await click("permissions");
 let info;
 for(let n=0;n<40;n++){
 info=Services.wm.getMostRecentWindow("Browser:page-info");
 if(info?.document.readyState==="complete")break;
 await wait(80)
 }
 check(info,"page info");info.close();
 await click("open");
 await click("performance");
 check(gBrowser.currentURI.spec==="about:processes","performance "+gBrowser.currentURI.spec);
 const privateWin=window.OpenBrowserWindow({private:true});
 try {
 for(let n=0;n<100&&!privateWin.document.getElementById("rv-site-open");n++)await wait(60);
 check(privateWin.document.documentElement.hasAttribute("rv-private-aurora"),"private");
 check(privateWin.document.getElementById("rv-site-open").getAttribute("label").length>1,"private text");
 check(!document.documentElement.hasAttribute("rv-private-aurora"),"normal");
 }finally{privateWin.close()}
 return [get("open").getAttribute("aria-label"),text,typeof gProtectionsHandler,typeof BrowserCommands.pageInfo];
 `);
 if(r.error)throw Error(r.error);
 const line=fs.readFileSync(p.join(__dirname,'site.txt'),'utf8').split(/\r?\n/).find(x=>x.startsWith(lang+'|'));
 assert.equal(r[0],line.split('|')[1]);
 assert.ok(r[1].includes('deniedPortAccess'));
 console.log('PASS',lang)
 }catch(e){console.error('FAIL',lang,String(e).slice(0,320));errors.push(lang)}
 finally{if(s)await s.close()}
 if(errors.length>=2)break;
 }
 assert.equal(errors.length,0);
})()
