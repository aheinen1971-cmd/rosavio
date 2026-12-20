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
    if (state.busy && state.queueHeight && currentURL && currentURL !== state.url && !urls.includes(currentURL)) {
      const url = currentURL;
      const add = document.createElement('button');
      add.textContent = mediaText('queueVideo') + ' · ' + state.queueHeight + 'p';
      add.disabled = urls.length >= 20;
      add.onclick = () => controller.add(url);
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
      remove.textContent = (index+1) + ' · ' + url.slice(-11) + ' · ' + mediaText('cancel');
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
    title.textContent = state.title || '';
    name.value = state.filenameTitle ?? state.title ?? '';
    name.disabled = state.busy || !state.choices.length;
    const key = JSON.stringify(state.choices);
    if (key !== choicesKey) {
      choicesKey = key;
      select.replaceChildren(...state.choices.map(choice => {
        const option = document.createElement('option');
        option.value = choice.selector;
        option.textContent = `${choice.height || '?'}p · ${mediaText(choice.merged ? 'youtubeMerge' : 'youtubeCombined')}`;
        return option;
      }));
      const combined = state.choices.find(c => !c.merged);
      if (combined) select.value = combined.selector;
    }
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
    if (state.phase === 'downloading' && Number.isFinite(state.percent)) {
      status.textContent += ` ${mediaNumber(state.percent,{maximumFractionDigits:0})} %`;
    }
    if (state.phase === 'downloading' && state.speed > 0 && Number.isFinite(state.speed)) {
      const mega = state.speed >= 1000000;
      const rate = mediaNumber(state.speed / (mega ? 1000000 : 1000), {
        style:'unit', unit:mega ? 'megabyte-per-second' : 'kilobyte-per-second',
        maximumFractionDigits:2, maximumSignificantDigits:3
      });
      status.textContent += ' · ' + rate;
      if (Number.isFinite(state.eta) && state.eta > 0 && Number.isFinite(state.percent)) {
        status.textContent += ' · ' + mediaText('youtubeTrackEta', {time:'\u2066' + formatDuration(Math.ceil(state.eta)) + '\u2069'});
      }
    }
  }
  async function tabChanged() {
    try {
      const [tab] = await browser.tabs.query({active:true,windowId:currentWindow.id});
      currentURL = background.videoFinderYouTubeURL(tab?.url || '');
    } catch { currentURL = null; }
    render();
  }
  detect.onclick = () => currentURL && controller.inspect(currentURL);
  name.oninput = () => controller.setFilenameTitle(name.value);
  function saveVideo() {
    if (controller.alreadySaved(select.value) && !confirm(mediaText('repeatVideo'))) return;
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
