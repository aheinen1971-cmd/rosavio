const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const source=file=>fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
(async()=>{
 const browser=await chromium.launch({channel:'msedge'});
 try {
 for(const locale of require('../scripts/requested-languages.json').locales){
  const page=await browser.newPage({locale});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  const base='scripts/rosavio-pages/rosavio-workspace';
  await page.setContent(source(base+'.html').replace(/<meta http-equiv[^>]+>|<script[^>]*><\/script>|<link[^>]*>/g,'')+'<main></main>');
  const messages=JSON.parse(source('media/_locales/'+locale.replace('-','_')+'/messages.json'));
  await page.evaluate(({messages,locale})=>{
    window.browser={i18n:{getMessage:key=>messages[key]?.message,getUILanguage:()=>locale},windows:{onRemoved:{addListener(){}}}};
  },{messages,locale});
  for(const file of [base+'-l10n',base,'media/l10n','media/queue','media/youtube-background'])
    await page.addScriptTag({content:source(file+'.js')});
  const result=await page.evaluate(async()=>{
    const check=(v,msg)=>{if(!v)throw Error(msg)};
    const steps=['A','B','C','D'].map(quote=>({quote,note:'',url:'https://example.org/'+quote}));
    document.dispatchEvent(new CustomEvent('RosavioWorkspaceResult',{detail:{notes:'',links:[],places:[],trail:{steps:[...steps],current:0,name:'T'}}}));
    document.addEventListener('click',e=>e.preventDefault());
    $('trail-search').value='example';filterTrail();
    const links=document.querySelectorAll('.trail-open-result');
    for(const i of [1,1,0,2,3])links[i].click();
    check([...$('trail-quick').querySelectorAll('a')].map(a=>a.textContent).join('')==='BDC','rank');
    editStep(1,0);
    check(!$('trail-quick').textContent.endsWith('B')&&!$('trail-quick').querySelector('a[href$="/B"]'),'removed');
    const first=data.trail.steps[0];
    data.trail.steps.push({...first,note:'keep'}, {...first});
    data.trail.current=data.trail.steps.length-1;
    renderTrail();
    check($('trail-merge').textContent===t('Identische Stellen zusammenführen'),'merge label');
    $('trail-merge').click();
    check(!$('trail-merge') && data.trail.steps.length===4 && data.trail.current===0 &&
      data.trail.steps[3].note==='keep' && trailDirty(),'merge');
    const order=[], labels=steps.map(()=>document.createElement('p')), ctrls=steps.map(()=>new AbortController());
    const tasks=ctrls.map((c,i)=>enqueueWithPosition(c.signal,async()=>{order.push(i);if(!i)throw Error('test')},labels[i]));
    ctrls[1].abort();
    check(labels[2].textContent.endsWith('2/3'),'position');
    await Promise.allSettled(tasks);
    check(order.join()==='0,2,3','fifo');
    let attempts=0, file;
    browser.downloads={search:async()=>[file],resume:async id=>{check(id===9,'same id');attempts++;file={state:'complete'}}};
    const timer=window.setTimeout;
    window.setTimeout=cb=>timer(cb,0);
    for(const error of ['USER_CANCELED','NETWORK_TIMEOUT']){
      file={state:'interrupted',canResume:true,error};
      await trackDirect(9,'Test','','',true);
    }
    window.setTimeout=timer;
    check(attempts===1,'retry');
    let emit,state;
    const sent=[];
    browser.runtime={connectNative:()=>({onMessage:{addListener(fn){emit=fn}},onDisconnect:{addListener(){}},postMessage(m){sent.push(m)}})};
    const c=getYouTubeController(1);
    c.subscribe(s=>state=s);
    const url=i=>'https://youtu.be/'+String(i).repeat(11);
    const ready=height=>{emit({type:'info',title:'Title',choices:[{selector:'test',height,merged:true}]});emit({type:'idle'})};
    c.inspect(url(1));ready(1080);c.download('test');
    check(c.add(url(2))&&!c.add(url(2))&&!c.add(url(1))&&!c.add('https://example.org'),'duplicates');
    c.add(url(3));c.add(url(4));c.remove(videoFinderYouTubeURL(url(4)));
    emit({type:'saved',path:'x'});check(sent.length===2,'premature');
    emit({type:'idle'});ready(1080);
    check(sent.length===4&&sent[3].filenameTitle==='Title'&&sent[3].url.endsWith('22222222222'),'next');
    emit({type:'saved',path:'x'});emit({type:'idle'});ready(720);
    check(state.code==='youtubeQualityChanged'&&sent.length===5&&state.queue.length===0,'quality');
    return [l10n.locale,$('trail-quick').firstChild.textContent,mediaText('queueVideo')];
  });
  assert.equal(result[0],locale);assert.ok(result[2]);assert.equal(result[1],require('../scripts/rosavio-pages/rosavio-workspace-locales.json')[locale]['Häufig geöffnet']);
  await page.evaluate(html=>{
    const doc=new DOMParser().parseFromString(html,'text/html');
    document.body.append(doc.querySelector('header'),doc.querySelector('#ask-folder').parentNode,doc.querySelector('#youtube'));
    const event={addListener(){},removeListener(){}};
    browser.tabs={onActivated:event,onUpdated:event,query:async()=>[{url:'https://youtu.be/22222222222'}]};
    browser.browserAction={onClicked:event};
    browser.windows.getCurrent=async()=>({id:2,incognito:false});
    browser.runtime.getBackgroundPage=async()=>({getYouTubeController,videoFinderYouTubeURL});
    const client=getYouTubeController(2,false);
    let send;
    browser.runtime.connectNative=()=>({onMessage:{addListener(fn){send=fn}},onDisconnect:{addListener(){}},postMessage(){}});
    client.inspect('https://youtu.be/11111111111');
    send({type:'info',title:'Original',choices:[{selector:'4k',height:2160,merged:true}]});
    send({type:'idle'});
    client.download('4k');
  },source('media/sidebar.html'));
  await page.addScriptTag({content:source('media/youtube-sidebar.js')});
  assert.ok(await page.getByText(messages.youtubeFolder.message,{exact:true}).isVisible());
  assert.ok(await page.getByText(messages.rememberQueue.message,{exact:true}).isVisible());
  await page.getByText(messages.queueVideo.message+' · 2160p',{exact:true}).click({timeout:2500});
  const remove=page.locator('#youtube button').filter({hasText:'22222222222'});
  await remove.click({timeout:2500});
  assert.equal(await remove.count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS',locale);
  await page.close();
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
