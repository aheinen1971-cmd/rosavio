const {chromium}=require('playwright');
const fs=require('fs'),assert=require('node:assert/strict'),http=require('http');
const remote=false;
const server=http.createServer((req,res)=>{
 let name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
 if(!/^[a-z0-9.-]+$/.test(name)||!fs.existsSync('docs/status/'+name)){res.writeHead(404);res.end();return}
 res.setHeader('content-type',name.endsWith('.html')?'text/html; charset=utf-8':name.endsWith('.css')?'text/css':'application/javascript');
 res.end(fs.readFileSync('docs/status/'+name))
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let b=await chromium.launch({channel:'msedge',headless:true});
 try {
 const base=remote?'https://aheinen1971-cmd.github.io/rosavio/status/':'http://127.0.0.1:'+server.address().port+'/';
 const langs='de en fr es nl it pt-PT pl cs da sv-SE nb-NO fi tr uk el ja ko ar he'.split(' ');
 const page=await b.newPage();page.setDefaultTimeout(10500);
 page.on('response',r=>{if(!r.ok())console.log(r.status(),r.url())}); page.on('requestfailed',r=>console.log(r.url(),r.failure()));let errors=[];page.on('pageerror',e=>console.log(String(e))||errors.push(String(e)));
 if(!remote)await page.route('https://**/*',r=>r.fulfill({json:{schema:1,checkedAt:new Date().toISOString(),liveCheckedAt:new Date().toISOString(),downloadHistory:JSON.parse(fs.readFileSync("scripts/download-history-seed.json")),rows:[{label:'DEB',version:'162.0.1',available:{version:'162.0.1',build:'20261217214259'},downloads:{current:0,total:7},state:'green',detail:'Geprüft und veröffentlicht',progress:{steps:Array(4).fill('success'),percent:100,note:'Geprüft und veröffentlicht'}}]}}));
 for(const lang of langs){
 console.log(lang); await page.setViewportSize({width:lang==='ar'||lang==='de'?390:1200,height:850});
 await page.goto(base+'?lang='+lang);

 const panel=page.locator('#history');
 await panel.locator('summary').click();
 assert.equal(await panel.locator('li').count(),15);
 assert.ok((await panel.locator('p').textContent()).length>15);
 for(const [key,n] of [['rosavio',40],['pdf',269],['deb',2]]){
   await panel.locator('button[value="'+key+'"]').click();
   assert.equal(await panel.locator('progress').first().evaluate(b=>b.value),n);
 }
 assert.match(await panel.locator('li').nth(1).innerText(),/—/);
 await page.click('#refresh');
 await page.waitForFunction(()=>!document.querySelector('#refresh').disabled);
 assert.equal(await panel.getAttribute('data-series'),'deb');
 assert.ok(await panel.evaluate(el=>el.open && el.scrollWidth<=el.clientWidth+1),lang);
 assert.deepEqual(errors,[]);
 }
 console.log('PASS',langs.length);
 }finally{await b.close();server.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
