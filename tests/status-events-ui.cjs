const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {base,launch,localSite}=require('./status-test-browser.cjs');
const locales=require('../scripts/requested-languages.json').locales.map(k=>({'en-US':'en','es-ES':'es'})[k]||k);
const out=path.resolve(__dirname,'evidence/status-events-ui');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 assert.equal(new Set(locales).size,20);
 const browser=await launch(),report=[];
 try{
  for(const lang of locales){
   const context=await browser.newContext({viewport:{width:1100,height:850}}),page=await context.newPage(),errors=[];
   await localSite(page,errors);
   await context.addInitScript(()=>{
    window.fixture={schema:1,upstream:'161.0.1',checkedAt:new Date().toISOString(),liveCheckedAt:new Date().toISOString(),rows:[
     {label:'Windows',version:'161.0.1',state:'green',detail:'Geprüft und veröffentlicht',available:{version:'161.0.1',build:'1'},progress:{percent:100,steps:['success','success','success','success']}},
     {label:'PDF Digital · Downloads',version:'10',state:'neutral',detail:'GitHub-Abrufe inklusive Tests; keine Personen- oder Installationszahl.'}]};
    window.fetch=async()=>{if(window.failFetch)throw Error('offline');return {ok:true,json:async()=>structuredClone(fixture)};};
   });
   await page.goto(`${base}status/?lang=${lang}`);
   await page.waitForFunction(()=>document.querySelectorAll('#rows tr').length===2);
   assert.equal(await page.locator('.new-event').count(),0);
   await page.evaluate(()=>{fixture.rows[1].version='11';fixture.checkedAt=new Date().toISOString();return refresh();});
   assert.equal(await page.locator('.new-event').count(),1);
   assert.ok(await page.locator('#mark-seen').isVisible());
   await page.evaluate(()=>refresh());assert.equal(await page.locator('.new-event').count(),1);
   const stored=await page.evaluate(()=>localStorage.getItem('rosavio-status-seen-v1'));
   await page.evaluate(()=>{failFetch=true;return refresh();});
   assert.equal(await page.evaluate(()=>localStorage.getItem('rosavio-status-seen-v1')),stored);
   await page.screenshot({path:path.join(out,lang+'.png'),fullPage:true});
   await page.locator('#mark-seen').click();assert.equal(await page.locator('.new-event').count(),0);
   await page.evaluate(()=>{failFetch=false;fixture.rows[0].state='red';fixture.rows[0].url='https://github.com/aheinen1971-cmd/rosavio/actions/runs/123';fixture.checkedAt=new Date().toISOString();return refresh();});
   assert.equal(await page.locator('.new-event').count(),1);
   const good=await page.evaluate(()=>localStorage.getItem('rosavio-status-seen-v1'));
   await page.evaluate(()=>{fixture.rows[0].state='invalid';return refresh();});
   assert.equal(await page.evaluate(()=>localStorage.getItem('rosavio-status-seen-v1')),good);
   assert.equal(await page.evaluate(()=>document.documentElement.dir),['ar','he'].includes(lang)?'rtl':'ltr');
   assert.deepEqual(errors,[]);report.push({lang,passed:true});await context.close();
  }
  fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(report,null,2));
  console.log('PASS 20 status DOM languages: first visit, changed downloads/errors, acknowledgement, persistence, failed/malformed responses, RTL');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
