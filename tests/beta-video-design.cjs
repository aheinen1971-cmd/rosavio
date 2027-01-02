// SPDX-License-Identifier: MPL-2.0
// Local fixture only. Browser downloads and the native helper are test doubles.
const assert=require('node:assert/strict');
module.exports=async function checkDesign(page,locale,messages,out) {
 const el=s=>page.locator(s);
 await page.evaluate(async () => {
   const video=document.createElement('video');
   video.muted=true;
   video.hidden=true;
   video.className='html5-main-video';
   document.body.append(video);
   await new Promise((ok,fail)=>{
     video.onloadeddata=ok; video.onerror=()=>fail(Error('fixture'));
     video.src='/vf-test.mp4';
   });
   browser.scripting.executeScript=async ({func})=>{
     const result=func();
     if(result?.src) result.url='https://youtu.be/aqz-KE-bpKQ';
     return [{result}];
   };
 });
 await el('#youtube-detect').click();
 await page.evaluate(()=>{
   receive({type:'info',title:'Nordlicht · Testfilm',choices:[720,1080,2160].map(height=>({
    selector:String(height),height,merged:height>720,estimatedBytes:90000000}))});
   receive({type:'idle'});
 });
 await page.waitForFunction(()=>document.querySelector('#vf-frame').naturalWidth===480);
 assert.equal(await el('#vf-quality-sizes bdi').count(),3);
 assert.equal(await el('#youtube-title').textContent(),'Nordlicht · Testfilm');
 assert.deepEqual(await el('#vf-presets button').allTextContents(),['720p','1080p','4K']);
 for(const height of ['1080','720','2160']){
   await el('#vf-presets button[value="'+height+'"]').click();
   assert.equal(await el('#youtube-quality').inputValue(),height);
   assert.equal(await el('#vf-presets [aria-pressed=true]').getAttribute('value'),height);
 }
 await el('#youtube-filename').fill('Test 4K');
 await el('#youtube-save').click();
 assert.equal(await page.evaluate(()=>sent.at(-1).selector),'2160');
 await page.evaluate(()=>{
   const real=Date.now;
   try {
    let now=real();
    Date.now=()=>now;
    for(const percent of [25,40]){
     receive({type:'progress',track:'video',phase:'downloading',speed:3000000,percent,bytes:percent*900000});
     now+=3000;
    }
   } finally {Date.now=real;}
   browser.tabs.query=async()=>[{id:2,title:'Testfilm 2 - YouTube',url:'https://youtu.be/123456789ab'}];
 });
 await el('#scan').click();
 await el('#vf-waiting button').click();
 assert.equal(await el('#vf-waiting button').count(),1);
 assert.ok((await el('#vf-waiting button').textContent()).includes('Testfilm 2'));
 assert.ok(await el('#youtube-save').isHidden());
 assert.ok((await el('#vf-active').textContent()).includes('2160p'));
 assert.ok(await el('#youtube-cancel').isVisible());
 assert.equal(await el('#youtube-progress').getAttribute('value'),'40');
 assert.equal(await el('#vf-percent').textContent(),new Intl.NumberFormat(locale,{style:'percent'}).format(.4));
 assert.ok((await el('#youtube-status').textContent()).includes(messages.youtubeTrackEta.message.split('{time}')[0]));
 assert.equal(await el('#vf-presets button:disabled').count(),3);
 for(const colorScheme of ['dark','light']){
   await page.emulateMedia({colorScheme});
   for(const width of [280,360]){
    await page.setViewportSize({width,height:900});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),locale+width);
   }
   assert.equal(await page.evaluate(()=>getComputedStyle(document.body).backgroundColor),
     colorScheme==='dark'?'rgb(9, 21, 42)':'rgb(237, 244, 255)');
   if(['de','ar'].includes(locale))await page.screenshot({path:require('node:path').join(out,locale+'-'+colorScheme+'.png'),fullPage:true});
 }
 await el('#vf-waiting button').click();
 await page.evaluate(()=>{receive({type:'saved',path:'Test 4K.mkv'});receive({type:'idle'});});
 assert.ok(await el('#vf-percent').isHidden());
 await el('#youtube-open').click();
 await el('#youtube-folder').click();
 assert.deepEqual(await page.evaluate(()=>sent.slice(-2).map(m=>m.action)),['openVideo','openFolder']);
 await page.evaluate(()=>{
   browser.tabs.query=async()=>[{id:1,url:'https://youtu.be/aqz-KE-bpKQ'}];
   browser.scripting.executeScript=async()=>{throw Error('Protected frame')};
 });
 await el('#scan').click();
 await el('#youtube-detect').click();
 assert.ok(await el('#vf-frame').isHidden());
 await page.evaluate(()=>{receive({type:'info',title:'Test',choices:[{selector:'18',height:360,merged:false}]});receive({type:'idle'});});
 assert.equal(await el('#vf-presets button').count(),0);
 await page.setViewportSize({width:320,height:900});
};
