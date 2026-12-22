const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../scripts/rosavio-pages');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const notes=JSON.parse(read('edition.json'));
const template=read('rosavio-details.html').replace(/<meta http-equiv[^>]+>|<link[^>]+>|<script.*?<\/script>/g,'');
(async()=>{
 const browser=await chromium.launch({channel:'msedge'});
 try {
 for(const version of [notes.version,'163.0']){
 const script=require('node:child_process').execFileSync(process.env.PYTHON||'python',['-c',
   "import sys,pathlib;sys.path.insert(0,'scripts');from edition_notes import bundle;p=pathlib.Path('scripts/rosavio-pages').resolve();sys.stdout.buffer.write(bundle((p/'rosavio-details.js').read_text(encoding='utf8'),p,sys.argv[1]).encode())",version],{cwd:path.resolve(__dirname,'..'),encoding:'utf8'});
 for(const locale of Object.keys(notes.notes)){
  const page=await browser.newPage({locale,offline:true,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('request',req=>errors.push(req.url()));
  await page.setContent(template);
  await page.addStyleTag({content:read('rosavio-details.css')});
  for(const file of ['rosavio-l10n.js','rosavio-workspace-l10n.js'])await page.addScriptTag({content:read(file)});
  await page.addScriptTag({content:script});
  for(const width of [320,960]){
   await page.setViewportSize({width,height:820});
   await page.emulateMedia({colorScheme:width===320?'dark':'light'});
   const info=await page.evaluate(({version,width})=>{
    const summary={version,buildID:'20261220180000',installed:width===960?[{version:'161.0.1',at:1700000000000}]:[],updateAllowed:width===960};
    document.addEventListener('RosavioSummaryRequest',()=>document.dispatchEvent(new CustomEvent('RosavioSummary',{detail:summary})),{once:true});
    document.getElementById('refresh').click();
    document.querySelector('#installed-updates').open=true;
    const d=document.querySelector('details');
    if(d)d.open=true;
    const h=document.documentElement;
    return [h.lang,h.dir,h.scrollWidth,document.querySelector('#build')?.textContent,
     [...document.querySelectorAll('.highlight p')].map(p=>p.textContent),d?.innerText,document.querySelector('.bloom').getBoundingClientRect().width];
   },{version,width});
   const words=JSON.parse(read('rosavio-workspace-locales.json'))[locale];
   assert.equal(await page.locator('#installed-updates summary').textContent(),words['Installierte Updates']);
   const entry=await page.locator('#installed-updates p').textContent();
   if(width===960)assert.ok(entry.includes('161.0.1'));
   else assert.equal(entry,words['Kein lokaler Verlauf verfügbar']);
   assert.equal(await page.locator('.sources a').count(),2);
   assert.ok((await page.locator('.sources a').last().getAttribute('href')).includes('/'+version+'/'));
   assert.deepEqual(errors,[]);
   assert.equal(info[0],locale);
   assert.equal(info[1],['ar','he'].includes(locale)?'rtl':'ltr');
   assert.ok(info[2]<=width,locale+' overflow '+info[2]);
   assert.ok(info[3].includes(version)&&info[3].includes('20261220180000'));
   assert.deepEqual(info[4],version===notes.version?notes.notes[locale]:[]);
   assert.ok(info[5]?.length>50&&info[6]>40);
   if(locale==='de'&&width===960&&version===notes.version)await page.screenshot({path:'../edition-preview.png'});
  }
  await page.evaluate(()=>document.dispatchEvent(new CustomEvent('RosavioSummary',{detail:{version:'999.9',buildID:'test'}})));
  assert.equal(await page.locator('.highlight').count(),0);
  if(version===notes.version) {
    await page.goto('about:blank');
    await page.setContent(template);
    await page.addStyleTag({content:read('rosavio-details.css')});
    for(const file of ['rosavio-l10n.js','rosavio-workspace-l10n.js'])await page.addScriptTag({content:read(file)});
    await page.addScriptTag({content:script.replace("location.href === 'about:rosavio-privacy'","true")});
    await page.evaluate(()=>document.dispatchEvent(new CustomEvent('RosavioSummary',{detail:{version:'162.0.1',buildID:'test'}})));
    assert.deepEqual(errors,[]);
    assert.equal(await page.locator('.bloom').isVisible(),true);
    assert.equal(await page.locator('#installed-updates').count(),0);
    assert.ok(await page.locator('#tracking').isVisible());
    assert.equal(await page.locator('.sources').count(),0);
  }
  await page.close();
 }
 console.log(version,'20 locales, compact dark and desktop light OK');
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
