/* User explicitly starts YouTube extraction; scanning alone sends no native request. */
(async () => {
  const background = await browser.runtime.getBackgroundPage();
  const currentWindow = await browser.windows.getCurrent();
  const controller = background.getYouTubeController(currentWindow.id, currentWindow.incognito!==false);
  const section = document.querySelector('#youtube');
  const detect = document.querySelector('#youtube-detect');
  const select = document.querySelector('#youtube-quality');
  const save = document.querySelector('#youtube-save');
  const cancel = document.querySelector('#youtube-cancel');
  const status = document.querySelector('#youtube-status');
  const progress = document.querySelector('#youtube-progress');
  const title = document.querySelector('#youtube-title');
  const name = document.querySelector('#youtube-filename');
  const presets=document.querySelector('#vf-presets');
  const percent=document.querySelector('#vf-percent');
  const frame=document.querySelector('#vf-frame');
  const queuedNames=new Map();
  let tabTitle='', scanID=0, pictureURL=null;
  // Only after an explicit click. Never fetch thumbnails, cookies or tab screenshots.
  async function localFrame(url) {
    pictureURL=null;
    frame.hidden=true; frame.removeAttribute('src');
    try {
      const [tab]=await browser.tabs.query({active:true,windowId:currentWindow.id});
      if (background.videoFinderYouTubeURL(tab?.url)!==url) return;
      const [capture]=await browser.scripting.executeScript({target:{tabId:tab.id},func:()=>{
        const v=document.querySelector('video.html5-main-video')||document.querySelector('video');
        if (!v || v.readyState<2 || !v.videoWidth || !v.videoHeight || v.mediaKeys) return null;
        const c=document.createElement('canvas'); c.width=480; c.height=270;
        const scale=Math.min(480/v.videoWidth,270/v.videoHeight);
        const w=v.videoWidth*scale,h=v.videoHeight*scale;
        c.getContext('2d').drawImage(v,(480-w)/2,(270-h)/2,w,h);
        return {url:location.href,src:c.toDataURL('image/jpeg',0.78)};
      }});
      const data=capture?.result;
      if (data?.src?.startsWith('data:image/jpeg;base64,') &&
          background.videoFinderYouTubeURL(data.url)===url && state.url===url && currentURL===url) {
        frame.src=data.src; controller.rememberFrame(url,data.src); pictureURL=url; frame.hidden=false;
      }
    } catch {} // A protected frame is optional.
  }
  const sizes=document.createElement("div");
  sizes.id="vf-quality-sizes";
  sizes.style.cssText="display:flex;flex-wrap:wrap;gap:4px 12px;font-size:0.9em";
  presets.after(sizes);
  function markQuality(){
    sizes.replaceChildren();
    const selected=state.choices.find(c=>c.selector===select.value);
    const format=document.querySelector('#vf-format');
    sizes.hidden=!selected||state.busy;
    format.textContent=selected ? mediaText(selected.merged?'youtubeMerge':'youtubeCombined') : '';
    for(const b of presets.children) {
      b.disabled=select.disabled;
      const bytes=state.choices.find(c=>c.selector===b.value)?.estimatedBytes;
      if(Number.isSafeInteger(bytes)&&bytes>0){
        const item=document.createElement("bdi");
        item.textContent=b.textContent+" ≈ "+mediaNumber(bytes/1048576,{maximumFractionDigits:1})+" MiB";
        if(b.value===select.value)item.style.fontWeight="bold";
        sizes.append(item);
      }
      b.setAttribute('aria-pressed',String(b.value===select.value));
    }
  }
  select.addEventListener('change',markQuality);
  let currentURL = null;
  let state = {phase:'idle',busy:false,choices:[]};
  let choicesKey = '';
  const actions=document.createElement('div');status.after(actions);
  const estimate = document.createElement('div');
  actions.before(estimate);
  function showEstimate() {
    estimate.textContent = '';
    if (!['detected','downloading','waiting','retrying'].includes(state.phase)) return;
    const active = state.phase !== 'detected';
    const size = state.choices.find(x=>x.selector===(active?state.selected:select.value))?.estimatedBytes;
    const count = 1+(state.queue?.length||0);
    if (!Number.isSafeInteger(size) || size<=0) return;
    const left = size*count-(active?state.receivedBytes:0);
    const seconds = state.phase==='downloading' && state.speed>0 && state.projectedRate>0 && left>0
      ? Math.ceil(left/state.projectedRate) : 0;
    estimate.textContent = mediaText('queueEstimate',{count:mediaNumber(count),
      size:mediaNumber(size*count/1048576,{maximumFractionDigits:1})+' MiB',
      time:seconds ? formatDuration(seconds) : '—'});
  }
  select.addEventListener('change',showEstimate);
  const waiting = document.createElement('div');
  waiting.id='vf-waiting'; estimate.id='vf-estimate';
  actions.after(waiting);
  const options=document.createElement('div');
  const label=document.createElement('label'), remember=document.createElement('input');
  remember.type='checkbox';
  remember.onchange=()=>controller.remember(remember.checked);
  label.append(remember,mediaText('rememberQueue'));
  options.append(label);
  function option(key,run){
    const button=document.createElement('button');
    button.textContent=mediaText(key);button.onclick=run;options.append(button);
    return button;
  }
  const restore=option('restoreQueue',()=>controller.remember(true,true));
  const clear=option('clearQueue',()=>controller.remember(false));
  const choose=option('youtubeFolder',()=>controller.chooseFolder());
  const path=document.createElement('div');path.dir='auto';
  options.append(path);waiting.after(options);
  let previousQueue;
  function showQueue() {
    const urls = state.queue || [];
    const key = JSON.stringify([currentURL,state.url,state.queueHeight,state.busy,urls]);
    if (previousQueue === key) return;
    previousQueue = key;
    waiting.replaceChildren();
    for(const url of queuedNames.keys()) if(!urls.includes(url)) queuedNames.delete(url);
    if (state.busy && state.queueHeight && currentURL && currentURL !== state.url && !urls.includes(currentURL)) {
      const url = currentURL;
      const add = document.createElement('button');
      add.textContent = mediaText('queueVideo') + ' · ' + state.queueHeight + 'p';
      add.disabled = urls.length >= 20;
      add.onclick = () => {
        if (tabTitle) queuedNames.set(url,tabTitle);
        controller.add(url);
      };
      waiting.append(add);
    }
    if (!urls.length) return;
    const label = document.createElement('p');
    label.textContent = mediaText('waiting') + ' (' + urls.length + ')';
    waiting.append(label);
    if (!state.busy) {
      const start = document.createElement('button');
      start.textContent = mediaText('resumeJob');
      start.onclick = () => controller.next();
      waiting.append(start);
    }
    urls.forEach((url,index) => {
      const remove = document.createElement('button');
      remove.dir='auto';
      remove.textContent = mediaNumber(index+1) + ' · ' + (queuedNames.get(url)||url.slice(-11)) + ' · ' + mediaText('cancel');
      remove.onclick = () => controller.remove(url);
      waiting.append(remove);
    });
  }
  const errors = new Set(['youtubeLogin','youtubeQualityChanged','youtubeUnavailable','youtubeNetwork',
    'youtubeFailed','youtubeRequestRejected','youtubeHelperUnavailable','youtubeDisconnected',
    'downloadDiskFull','downloadSaveDenied','downloadBlocked','downloadRateLimited',
    'downloadIncomplete','downloadToolsMissing','downloadSecure']);
  function render() {
    showQueue();
    document.querySelector('#youtube-result').hidden = state.phase !== 'saved' || state.busy;
    document.querySelector('#youtube-open-error').textContent = state.openFailed ? mediaText('openFailed') : '';
    section.hidden = !currentURL && state.phase === 'idle' && !state.restorable && !state.queue?.length && !state.remembered;
    label.hidden=currentWindow.incognito!==false || !!state.restorable || !!state.ownedElsewhere;
    remember.checked=!!state.remembered;
    restore.hidden=clear.hidden=!state.restorable;
    restore.disabled=state.busy || !!state.queue?.length;
    choose.disabled=state.busy;
    path.textContent=state.storageFailed || state.folderError ? mediaText('downloadSaveDenied') : state.folder || '';
    detect.disabled = state.busy || !currentURL;
    save.disabled = state.busy || !state.choices.length;
    cancel.disabled = !state.busy || !!state.picking;
    select.disabled = state.busy || !state.choices.length;
    section.dataset.phase=state.phase;
    title.textContent = state.title || (currentURL && (!state.url || state.url===currentURL) ? tabTitle : '');
    if (pictureURL !== state.url) {frame.hidden=true; frame.removeAttribute('src'); pictureURL=null;}
    const known=state.phase==='downloading' && Number.isFinite(state.percent);
    percent.hidden=!known;
    percent.textContent=known ? mediaNumber(state.percent/100,{style:'percent'}) : '';
    name.value = state.filenameTitle ?? state.title ?? '';
    name.disabled = state.busy || !state.choices.length;
    const key = JSON.stringify(state.choices);
    if (key !== choicesKey) {
      choicesKey = key;
      select.replaceChildren(...state.choices.map(choice => {
        const option = document.createElement('option');
        option.value = choice.selector;
        const repeated=state.choices.some(c=>c!==choice && c.height===choice.height);
        option.textContent=(choice.height || '?')+'p'+(repeated?' · '+mediaText(choice.merged?'youtubeMerge':'youtubeCombined'):'');
        return option;
      }));
      const combined = state.choices.find(c => !c.merged);
      if (combined) select.value = combined.selector;
      presets.replaceChildren();
      for(const height of [720,1080,2160]) {
        const matches=state.choices.filter(c=>c.height===height);
        const choice=matches.find(c=>!c.merged)||matches[0];
        if(!choice) continue;
        const b=document.createElement('button');
        b.value=choice.selector; b.dir='ltr';
        b.textContent=height===2160?'4K':height+'p';
        b.title=Array.from(select.options).find(o=>o.value===b.value).textContent;
        b.onclick=()=>{select.value=b.value; select.dispatchEvent(new Event('change'));};
        presets.append(b);
      }
    }
    if(state.busy && state.selected) select.value=state.selected;
    section.dataset.busy=String(!!state.busy);
    const active=document.querySelector('#vf-active');
    const chosen=state.choices.find(c=>c.selector===state.selected);
    active.hidden=!state.busy || !chosen;
    active.textContent=active.hidden?'':[(name.value!==title.textContent?name.value:''),chosen.height+'p · '+mediaText(chosen.merged?'youtubeMerge':'youtubeCombined')].filter(Boolean).join('\n');
    markQuality();
    showEstimate();
    progress.hidden = !state.busy;
    if (state.phase === 'downloading' && Number.isFinite(state.percent)) progress.value = state.percent;
    else progress.removeAttribute('value');
    const phaseKeys = {idle:'youtubeHint',inspecting:'youtubeInspecting',detected:'youtubeDetected',
      downloading:'youtubeDownloading',processing:'youtubeProcessing',saved:'youtubeSaved',
      cancelled:'youtubeCancelled',cleanup:'youtubeCleanup',waiting:'youtubeWaiting',
      retrying:'youtubeRetrying',verifying:'youtubeVerifying'};
    if (state.phase === 'downloading') phaseKeys.downloading =
      {video:'youtubeDownloadingVideo',audio:'youtubeDownloadingAudio',combined:'youtubeDownloadingCombined'}[state.track] || 'youtubeDownloading';
    status.textContent = state.phase === 'error' ? mediaText(errors.has(state.code) ? state.code : 'youtubeFailed') :
      mediaText(phaseKeys[state.phase] || 'youtubeHint', {path:state.path || ''});
    actions.replaceChildren();
    if(state.phase==='error'&&!state.busy)mediaErrorActions(actions,{
      code:state.code,pageURL:state.url,
      retry:()=>state.choices.length&&state.code!=='youtubeQualityChanged' ? saveVideo() : controller.inspect(state.url,true)
    });
    if (state.phase === 'downloading' && state.speed > 0 && Number.isFinite(state.speed)) {
      const mega = state.speed >= 1000000;
      const rate = mediaNumber(state.speed / (mega ? 1000000 : 1000), {
        style:'unit', unit:mega ? 'megabyte-per-second' : 'kilobyte-per-second',
        maximumFractionDigits:2, maximumSignificantDigits:3
      });
      status.textContent += (/[:：]\s*$/.test(status.textContent) ? ' ' : ' · ') + rate;
      if (Number.isFinite(state.eta) && state.eta > 0 && Number.isFinite(state.percent)) {
        status.textContent += ' · ' + mediaText('youtubeTrackEta', {time:'\u2066' + formatDuration(Math.ceil(state.eta)) + '\u2069'});
      }
    }
  }
  async function tabChanged() {
    const request=++scanID;
    try {
      const [tab] = await browser.tabs.query({active:true,windowId:currentWindow.id});
      if (request!==scanID) return;
      tabTitle=String(tab?.title||'').replace(/ - YouTube$/, '').trim();
      currentURL = background.videoFinderYouTubeURL(tab?.url || '');
    } catch { if(request!==scanID)return; currentURL = null; tabTitle=""; }
    render();
  }
  detect.onclick = () => { if(currentURL){controller.inspect(currentURL); localFrame(currentURL);} };
  name.oninput = () => controller.setFilenameTitle(name.value);
  function saveVideo() {
    if (controller.alreadySaved(select.value) && !confirm(mediaText('repeatVideo'))) return;
    if(!pictureURL&&currentURL&&currentURL===state.url)void localFrame(currentURL);
    return controller.download(select.value);
  }
  save.onclick = saveVideo;
  cancel.onclick = () => controller.cancel();
  document.querySelector('#youtube-open').onclick = () => controller.openSaved();
  document.querySelector('#youtube-folder').onclick = () => controller.openSaved(true);
  const unsubscribe = controller.subscribe(value => { state=value; render(); });
  const activated = info => { if(info.windowId===currentWindow.id) tabChanged(); };
  const updated = (id, change, tab) => { if(tab.active && tab.windowId===currentWindow.id && (change.url || change.status==='complete')) tabChanged(); };
  browser.tabs.onActivated.addListener(activated);
  browser.tabs.onUpdated.addListener(updated);
  // A toolbar click can newly grant activeTab while the sidebar is already open.
  browser.browserAction.onClicked.addListener(tabChanged);
  document.querySelector('#scan').addEventListener('click', tabChanged);
  window.addEventListener('pagehide', () => {
    unsubscribe(); browser.tabs.onActivated.removeListener(activated); browser.tabs.onUpdated.removeListener(updated);
    browser.browserAction.onClicked.removeListener(tabChanged);
    document.querySelector('#scan').removeEventListener('click', tabChanged);
  },{once:true});
  await tabChanged();
})();
