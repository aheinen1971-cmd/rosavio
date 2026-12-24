const jobs = new Map();
// Per-window memory only. Keep query strings intact, since they can identify different videos.
const completedVideos = new Set();
function rememberVideo(key) {
  completedVideos.delete(key);
  completedVideos.add(key);
  if (completedVideos.size > 100) completedVideos.delete(completedVideos.values().next().value);
}
function downloadStatus(url) {
  return jobs.has(url) ? 'active' : completedVideos.has(url) ? 'saved' : '';
}
let tail = Promise.resolve();

const waitingJobs = new Map();
function enqueueWithPosition(signal, download, status) {
  function refresh() {
    let position = 0;
    for (const label of waitingJobs.values()) {
      label.textContent = mediaText('waiting') + ' · ' + (++position) + '/' + waitingJobs.size;
    }
  }
  function leave() {
    if (waitingJobs.delete(signal)) refresh();
  }
  if (status && !signal.aborted) {
    waitingJobs.set(signal, status);
    signal.addEventListener('abort', leave, {once:true});
    refresh();
  }
  return enqueue(signal, () => {
    signal.removeEventListener('abort', leave);
    leave();
    if (status) status.textContent = mediaText('waiting');
    return download();
  });
}

async function savedActions(container, id) {
  let file;
  try { [file] = await browser.downloads.search({id}); }
  catch { const error=document.createElement('p');error.textContent=mediaText('openFailed');container.append(error);return; }
  if (!file || file.state !== 'complete') return;
  const result = document.createElement('div');
  const name = document.createElement('p');
  name.dir = 'auto'; name.textContent = file.filename || '';
  const error = document.createElement('p'); error.setAttribute('role','status');
  result.append(name);
  for (const [key, action] of [['openVideo',()=>browser.downloads.open(id)],['openFolder',()=>browser.downloads.show(id)]]) {
    const button = document.createElement('button');button.textContent = mediaText(key);
    button.onclick = () => { error.textContent='';try { Promise.resolve(action()).catch(()=>{error.textContent=mediaText('openFailed');}); } catch { error.textContent=mediaText('openFailed'); } };
    result.append(button);
  }
  result.append(error);container.append(result);
}

function enqueue(signal, download) {
  const task = tail.then(() => {
    if (!signal.aborted) return download();
  });
  tail = task.catch(() => {});
  return task;
}

function addDownload(mediaURL, videoTitle, pageURL, ask=false) {
  let row = jobs.get(mediaURL);
  if (row) {
    row.focus();
    return;
  }
  row = document.querySelector('template').content.firstElementChild.cloneNode(true);
  row.querySelector('h2').textContent = videoTitle || new URL(mediaURL).pathname.split('/').pop() || mediaText('video');
  jobs.set(mediaURL, row);
  document.querySelector('main').append(row);
  setupDownload(row, mediaURL, videoTitle, pageURL, ask);
}

function waitForFile(id) {
  return new Promise((resolve,reject) => {
    function finish(state, reason) {
      if (state !== 'complete' && state !== 'interrupted') return;
      browser.downloads.onChanged.removeListener(changed);
      if (state === 'complete') resolve();
      else reject(mediaDownloadError(reason));
    }
    function changed(delta) {
      if (delta.id === id && delta.state?.current === 'interrupted') {
        // The browser may deliver the interruption reason separately from state.
        browser.downloads.search({id}).then(([file]) => finish('interrupted',delta.error?.current || file?.error), () => finish('interrupted',delta.error?.current));
      } else if (delta.id === id) finish(delta.state?.current);
    }
    browser.downloads.onChanged.addListener(changed);
    browser.downloads.search({id}).then(([file]) => finish(file?.state ?? 'interrupted', file?.error), () => finish('interrupted'));
  });
}

function setupDownload(row, mediaURL, videoTitle, pageURL, ask=false) {
  const name = row.querySelector('.filename-title');
  name.value = videoTitle || mediaText('video');
  let downloadTitle = name.value;
  const statusLine=row.querySelector('.status');
  const bar=row.querySelector('progress');
  const files=row.querySelector('.files');
  const cancel = row.querySelector('.cancel');
  const controller = new AbortController();
  cancel.onclick = () => {
    cancel.disabled = true;
    controller.abort();
  };
  const quality = row.querySelector('.quality');
  const choices = row.querySelector('.choices');
  const save = row.querySelector('.save');
  const restart = row.querySelector('.restart');
  const manualURLs = [];
  restart.onclick = () => {
    controller.abort();
    for (const url of manualURLs) URL.revokeObjectURL(url);
    jobs.delete(mediaURL);
    row.remove();
    addDownload(mediaURL, name.value.trim() || videoTitle, pageURL, ask);
  };
  let plan, selection = 0;
  const heights = new Map();

  let pause;
  const load = async (url, options) => {
    if (pause) await pause.wait();
    return fetch(url, {...options, signal:controller.signal});
  };

  function failed(error) {
    const code=error?.mediaCode || 'unexpected';
    restart.hidden = !mediaRetryAllowed(code);
    row.querySelector('.error-actions')?.remove();
    if(!controller.signal.aborted)mediaErrorActions(row,{code,pageURL});
    statusLine.textContent = controller.signal.aborted ? mediaText('cancelled') : mediaText('failed', {error:mediaErrorText(error)});
  }
  controller.signal.addEventListener('abort', () => {
    selection++;
    plan = null;
    save.hidden = cancel.hidden = choices.hidden = true;
    restart.hidden = false;
    statusLine.textContent = mediaText('cancelled');
  });
  async function showPlan(getList, audioURL) {
    const current = ++selection;
    restart.hidden = true;
    plan = null;
    save.disabled = true;
    save.hidden = true;
    statusLine.textContent = mediaText('durationLoading');
    try {
      const next = mediaPlan(await getList());
      if (audioURL) next.audioURL = audioURL;
      if (current !== selection) return;
      plan = next;
      save.dataset.audioOrigin = audioURL && new URL(audioURL).origin !== new URL(mediaURL).origin ? new URL(audioURL).origin : '';
      statusLine.textContent = Number.isFinite(plan.seconds) ? mediaText('duration', {duration:formatDuration(plan.seconds)}) : mediaText('durationUnknown');
      save.hidden = save.disabled = false;
    } catch (error) { if (current === selection) failed(error); }
  }
  async function prepare() {
    try {
      const first = await readList(mediaURL, load);
      if (controller.signal.aborted) return;
      const variants = variantsOf(first);
      if (!variants.length) return showPlan(() => first);
      for (const [index,v] of variants.entries()) {
        const size = v.height ? v.height+'p'+(v.height === 2160 ? ' (4K)' : '') : mediaText('resolutionUnknown');
        const rate = v.rate ? ' · '+mediaNumber(v.rate/1000000)+' Mbit/s' : '';
        heights.set(v.url,v.height);
        quality.add(new Option((index === 0 ? mediaText('best') : '') + size + rate, v.url));
      }
      choices.hidden = false;
      quality.onchange = () => {
        acknowledged = null;
        const variant = variants[quality.selectedIndex];
        return showPlan(() => readList(variant.url,load), variant.audioURL);
      };
      await quality.onchange();
    } catch (error) { failed(error); }
  }
  let acknowledged = null;
  save.onclick = async () => {
    if (!plan || save.disabled || controller.signal.aborted) return;
    const key = JSON.stringify([mediaURL, quality.value]);
    if (completedVideos.has(key) && acknowledged !== key) {
      acknowledged = key;
      statusLine.textContent = mediaText('alreadySaved');
      return;
    }
    save.disabled = save.hidden = true;
    downloadTitle = name.value.trim() || videoTitle || mediaText('video');
    name.disabled = true;
    quality.disabled = true;
    statusLine.textContent = mediaText('waiting');
    pause = pauseControl(row, controller.signal);
    return enqueueWithPosition(controller.signal, download, statusLine).finally(() => pause.finish());
  };
  async function download() {
    try {
      await pause.wait();
      const audioPlan = plan.audioURL ? mediaPlan(await readList(plan.audioURL,load)) : null;
      function progress(done,total,bytes) {
        bar.hidden = false;
        bar.max = total;
        bar.value = done;
        const percent = Math.floor(100*done/total);
        const size = mediaNumber(bytes/1000000,{maximumFractionDigits:1});
        statusLine.textContent = mediaText('progress', {percent:mediaNumber(percent),done:mediaNumber(done),total:mediaNumber(total),size});
      }
      let result = await assembleSections(plan.sections, progress, load, controller.signal);
      if (audioPlan) {
        const sound = await assembleSections(audioPlan.sections, progress, load, controller.signal);
        if (result.length !== 1 || sound.length !== 1) throw mediaError('trackFormat');
        statusLine.textContent = mediaText('merging');
        const {mergeTracks} = await import('./merge.mjs');
        result = [await mergeTracks(result[0].blob, sound[0].blob, controller.signal)];
      }
      await pause.wait();
      pause.finish();
      cancel.hidden = true;
      bar.hidden = true;
      let submitted = 0;
      for (const [index,file] of result.entries()) {
        const url = URL.createObjectURL(file.blob);
        const suffix = result.length > 1 ? '-'+mediaText('part')+'-'+String(index+1).padStart(2,'0') : '';
        const filename = videoFilename(downloadTitle, heights.get(quality.value), suffix, file.ext);
        try {
          const id = await browser.downloads.download({url,filename:typeof sortedVideoPath==="function"
            ? sortedVideoPath(filename,pageURL,ask,window.rosavioSortMode) : filename,saveAs:ask,conflictAction:'uniquify'});
          await waitForFile(id);
          await savedActions(files, id);
          submitted++;
          URL.revokeObjectURL(url);
        } catch {
          manualURLs.push(url);
          const link = document.createElement('a');
          link.href = url;
          link.download = filename;
          link.textContent = mediaText('manual', {name:filename});
          const row = document.createElement('p');
          row.append(link);
          files.append(row);
        }
      }
      if (submitted && submitted === result.length) {
        rememberVideo(JSON.stringify([mediaURL, quality.value]));
        statusLine.textContent = submitted === 1 ? mediaText('saved') : mediaText('partsSaved', {count:mediaNumber(submitted)});
      } else {
        statusLine.textContent = mediaText('partialSaved', {done:mediaNumber(submitted),total:mediaNumber(result.length)});
      }
      restart.hidden=false;
    }catch(error){failed(error);}
    finally{bar.hidden=true; cancel.hidden=true;}
  }
  prepare();
}

function pauseControl(row, signal) {
  const button = document.createElement('button');
  let resume;
  button.textContent = mediaText('pauseJob');
  button.onclick = () => {
    if (resume) {
      resume(); resume = null;
      button.textContent = mediaText('pauseJob');
    } else {
      gate = new Promise(resolve => { resume = resolve; });
      button.textContent = mediaText('resumeJob');
    }
  };
  let gate = Promise.resolve();
  signal.addEventListener('abort', () => { resume?.(); resume = null; button.remove(); }, {once:true});
  row.append(button);
  return {wait:async () => { while (resume) await gate; signal.throwIfAborted(); }, finish:()=>button.remove()};
}

function queueDirect(url, filename, title, pageURL, ask=false) {
  if (jobs.has(url)) return;
  const row = document.createElement('section');
  const label = document.createElement('h2');
  const status = document.createElement('p');
  const cancel = document.createElement('button');
  const controller = new AbortController();
  label.textContent = title;
  status.textContent = mediaText('waiting');
  cancel.textContent = mediaText('cancel');
  cancel.onclick = () => { controller.abort(); row.remove(); jobs.delete(url); };
  row.append(label,status,cancel);
  const pause = pauseControl(row,controller.signal);
  jobs.set(url,row);
  document.querySelector('main').append(row);
  return enqueueWithPosition(controller.signal, async () => {
    try {
      await pause.wait();
      pause.finish(); cancel.disabled = true;
      const id = await browser.downloads.download({url,filename:typeof sortedVideoPath==="function"
            ? sortedVideoPath(filename,pageURL,ask,window.rosavioSortMode) : filename,saveAs:ask,conflictAction:'uniquify'});
      row.remove();
      await trackDirect(id,title,pageURL,url,true);
    } catch (error) {
      if (!controller.signal.aborted) {
        status.textContent = mediaErrorText(error);
        cancel.disabled = false;
      }
    } finally { if (jobs.get(url) === row) jobs.delete(url); }
  }, status);
}

function directResumable(file) {
  return file?.state === 'interrupted' && file.canResume === true &&
    ['NETWORK_FAILED','NETWORK_TIMEOUT','NETWORK_DISCONNECTED','FILE_NO_SPACE',
     'FILE_ACCESS_DENIED','FILE_READ_ONLY','FILE_TOO_SHORT'].includes(file.error);
}

async function trackDirect(id, title, pageURL, url, autoResume=false) {
  const row = document.createElement('section');
  const heading = document.createElement('h2');
  const progress = document.createElement('progress');
  const status = document.createElement('p');
  heading.textContent = title;
  const toggle = document.createElement('button');
  const cancel = document.createElement('button');
  cancel.textContent = mediaText('cancel');
  const delays = autoResume ? [2000,5000,10000] : [];
  let cancelled = false;
  cancel.onclick = () => {
    cancelled = true;
    return browser.downloads.cancel(id).catch(error => status.textContent = mediaErrorText(error));
  };
  row.append(heading, progress, status, toggle, cancel);
  document.querySelector('main').append(row);
  for (;;) {
    const [file] = await browser.downloads.search({id});
    // Bounded retries, on the same browser download only. Never restart a file.
    const transient = item => directResumable(item) && item.error.startsWith('NETWORK_') && !item.paused;
    if (delays.length && !cancelled && transient(file)) {
      const delay = delays.shift();
      toggle.disabled = true;
      status.textContent = mediaText('youtubeRetrying')+' · '+(3-delays.length)+'/3';
      await new Promise(resolve => setTimeout(resolve, delay));
      if(cancelled) { row.remove(); return; }
      toggle.disabled = false;
      const [latest] = await browser.downloads.search({id});
      if (!cancelled && transient(latest)) {
        try { await browser.downloads.resume(id); } catch { /* manual retry remains available */ }
      }
      continue;
    }
    if (!file || file.state !== 'in_progress') {
      toggle.remove(); cancel.remove();
      progress.hidden = true;
      if (directResumable(file) && file.totalBytes > 0 && file.bytesReceived > 0) {
        progress.max = file.totalBytes;
        progress.value = file.bytesReceived;
        progress.hidden = false;
      }
      status.textContent = file?.state === 'complete' ? mediaText('saved') : mediaDownloadError(file?.error).message;
      if (file?.state === 'complete') { if(url) rememberVideo(url); await savedActions(row, id); }
      else if(file?.error!=='USER_CANCELED')mediaErrorActions(row,{
        code:mediaDownloadError(file?.error).mediaCode,pageURL,
        retryLabel:mediaText('resumeJob'),
        retry:directResumable(file) ? async()=>{
          if (url && (jobs.has(url) || completedVideos.has(url))) {
            status.textContent = completedVideos.has(url) ? mediaText('saved') : mediaText('interrupted');
            return;
          }
          if (url) jobs.set(url,row);
          try {
            const [latest] = await browser.downloads.search({id});
            if (directResumable(latest)) await browser.downloads.resume(id);
            row.remove();
            await trackDirect(id,title,pageURL,url);
          } catch(error) {
            status.textContent = mediaErrorText(error);
            throw error;
          } finally {
            if (url && jobs.get(url) === row) jobs.delete(url);
          }
        } : null
      });
      return;
    }
    const caption = mediaText(file.paused ? 'resumeJob' : 'pauseJob');
    if (toggle.textContent !== caption) toggle.textContent = caption;
    toggle.onclick = async () => {
      toggle.disabled = true;
      try { await (file.paused ? browser.downloads.resume(id) : browser.downloads.pause(id)); }
      catch (error) { status.textContent = mediaErrorText(error); }
      finally { toggle.disabled = false; }
    };
    if (file.totalBytes > 0) {
      progress.max = file.totalBytes;
      progress.value = file.bytesReceived;
    }
    status.textContent = mediaText('loaded', {size:mediaNumber(file.bytesReceived/1000000,{minimumFractionDigits:1,maximumFractionDigits:1})});
    await new Promise(resolve => setTimeout(resolve, 500));
  }
}
