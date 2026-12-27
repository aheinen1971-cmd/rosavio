// Test the site's own assets without polling GitHub or Cloudflare.
const {base,launch,localSite}=require('./status-test-browser.cjs');
const path=require('node:path'),assert=require('node:assert/strict');
const locales=require('../scripts/requested-languages.json').locales.map(k=>({'en-US':'en','es-ES':'es'})[k]||k);
(async()=>{
 const browser=await launch();
 try{
 assert.equal(locales.length,20);
 for(const lang of locales){
 const p=await browser.newPage({colorScheme:'dark', viewport:{width:1280,height:770}});
 const errors=[];
 await localSite(p,errors);
 p.setDefaultTimeout(4000);
 const goto=async key=>{
   await p.goto(base+'status/?lang='+lang+'&project='+key);
   await p.waitForSelector('.mode');
 };
 const toggle=()=>p.click('.mode');
 const check=async (key,mode)=>{
   const s=await p.evaluate(()=>{const d=document.documentElement;
    return [d.dataset.project,d.dataset.mode,d.lang,getComputedStyle(document.body).getPropertyValue('--paper').trim(),
      getComputedStyle(document.body,'::before').backgroundImage,document.querySelector('.mode').getAttribute('aria-pressed'),
      document.querySelector('.mode').textContent.trim().slice(1).trim(),centerWords[statusLanguage].split('|')[1],d.scrollWidth-innerWidth]});
   assert.deepEqual(s.slice(0,4),[key,mode,lang,key==='beta'?(mode==='night'?'#020b1a':'#051b42'):mode==='night'?'#161522':'#fffafa']);
   assert.ok(s[4].includes(key==='beta'?'blue-vine.webp':'red-vine.webp'));
   assert.equal(s[5],String(mode==='night'));assert.equal(s[6],s[7]);
   assert.ok(s[8]<=1,lang+' overflow '+s[8]);
   assert.deepEqual(errors,[]);
 };
 await goto('stable');await check('stable','day');
 if(lang==='de'&&process.env.ROSE_SHOTS)await p.screenshot({path:path.join(process.env.ROSE_SHOTS,'stable.png')});
 await p.click('.project.beta');await check('beta','day');
 if(lang==='de'&&process.env.ROSE_SHOTS)await p.screenshot({path:path.join(process.env.ROSE_SHOTS,'beta.png')});
 await toggle();await check('beta','night');
 await p.click('.project.stable');await check('stable','day');
 await p.setViewportSize({width:360,height:780});
 await goto('beta');await check('beta','night');
 await toggle();await check('beta','day');
 await p.click('.project.stable');await toggle();await check('stable','night');
 await p.emulateMedia({colorScheme:'light'});await goto('stable');await check('stable','night');
 await toggle();await check('stable','day');
 await p.close();console.log('PASS',lang);
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
