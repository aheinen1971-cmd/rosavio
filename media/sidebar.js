const statusLine = document.querySelector('#status');
const list = document.querySelector('#list');
const more = document.querySelector('#more');
const alternatives = document.querySelector('#alternatives');
const scanButton = document.querySelector('#scan');

function findVideos() {
  const found = new Map();
  let playingWithoutSource = false;
  const pattern = /\.(mp4|m4v|webm|mov|ogv)$/i;
  function add(raw, playerSource, playing = false, seconds, title, height) {
    if (!raw) return;
    let url;
    try { url = new URL(raw, document.baseURI); } catch { return; }
    if (!['http:', 'https:'].includes(url.protocol)) return;
    const playlist = /\.m3u8$/i.test(url.pathname);
    const fragment = /(?:_h26[45]_init_|^mrg_.*_h26[45]_\d+_)/i.test(url.pathname.split('/').pop());
    if (/\.(mpd|m4s|ts)$/i.test(url.pathname)) return;
    if (!playerSource && !playlist && !pattern.test(url.pathname)) return;
    const previous = found.get(url.href);
    found.set(url.href, {
      url: url.href, playlist, fragment, pageURL:location.href,
      title: title || previous?.title || document.title,
      height: height || previous?.height, preview:previous?.preview,
      seconds: Number.isFinite(seconds) && seconds > 0 ? seconds : previous?.seconds,
      name: url.pathname.split('/').pop() || 'Video',
      playing: playing || Boolean(previous?.playing)
    });
  }
  // At most one local frame per scan and frame. No external images or page screenshots.
  let attempted = false;
  for (const video of document.querySelectorAll('video')) {
    const rect = video.getBoundingClientRect();
    const visible = Math.min(rect.right, innerWidth) > Math.max(rect.left, 0)
      && Math.min(rect.bottom, innerHeight) > Math.max(rect.top, 0);
    const active = visible && !video.paused && !video.ended && video.readyState >= 2;
    if (active && !/^https?:/i.test(video.currentSrc)) playingWithoutSource = true;
    const title = video.title || video.getAttribute('aria-label') ||
      document.querySelector('meta[property="og:title"]')?.content || document.title;
    add(video.currentSrc, true, active, video.duration, title, video.videoHeight);
    const hit = found.get(video.currentSrc);
    if (!attempted && active && hit && video.videoWidth && video.videoHeight && !video.mediaKeys) {
      attempted = true;
      try {
        const c = document.createElement('canvas');
        c.width=480; c.height=270;
        const scale=Math.min(c.width/video.videoWidth,c.height/video.videoHeight);
        const w=video.videoWidth*scale, h=video.videoHeight*scale;
        c.getContext('2d').drawImage(video,(480-w)/2,(270-h)/2,w,h);
        hit.preview=c.toDataURL('image/jpeg',0.78);
      } catch {} // Cross-origin canvas protection stays in effect.
    }
    add(video.src, true);
    for (const source of video.querySelectorAll('source[src]')) {
      if (!/dash\+xml/i.test(source.type)) add(source.src, true);
    }
  }
  for (const link of document.querySelectorAll('a[href]')) add(link.href, false);
  for (const entry of performance.getEntriesByType('resource')) add(entry.name, false);
  return {videos:[...found.values()], playingWithoutSource};
}

function requestServer(origin) {
  const server = new URL(origin);
  const permission = {origins:[server.protocol + '//' + server.hostname + '/*']};
  // Request during the click. Firefox may already grant access through a site permission.
  return browser.permissions.request(permission).catch(() => browser.permissions.contains(permission));
}

function renderRow(video, container) {
  const row = document.createElement('li');
  if (video.preview?.startsWith('data:image/jpeg;base64,')) {
    const frame=document.createElement('img');
    frame.alt=''; frame.src=video.preview; frame.className='vf-frame';
    row.append(frame);
  }
  if (video.title && video.title !== video.name) {
    const heading=document.createElement('strong');
    heading.dir='auto'; heading.textContent=video.title; row.append(heading);
  }
  const displayName = video.name === 'Video' ? mediaText('video') : video.name;
  row.append(video.playlist ? mediaText('playlist', {name:displayName}) : displayName);
  if (video.seconds) row.append(' · ' + formatDuration(video.seconds));
  if (video.height) row.append(' · ' + video.height + 'p');
  const label = document.createElement('label');
  label.textContent = mediaText('filenameTitle');
  const name = document.createElement('input');
  name.type = 'text'; name.maxLength = 180; name.dir = 'auto';
  name.value = video.title || mediaText('video');
  label.append(name); row.append(label);
  const save = document.createElement('button');
  save.className='vf-primary';
  save.textContent = mediaText('save');
  if (video.playlist) save.textContent = mediaText('details');
  save.onclick = async () => {
    if (save.disabled) return;

    save.disabled = true;
    row.querySelector('.error-actions')?.remove();
    if (video.playlist) {
      const origin = new URL(video.url).origin + '/*';
      try {
        const granted = await requestServer(origin);
        if (!granted) { statusLine.textContent = mediaText('videoAccess'); return; }
        const queue=await queueReady;
        if(queue.downloadStatus(video.url)==='active')statusLine.textContent=mediaText('alreadyQueued');
        queue.addDownload(video.url, name.value.trim() || video.title, video.pageURL, !!document.querySelector('#ask-folder')?.checked);
      } catch { statusLine.textContent = mediaText('queueError'); }
      finally { save.disabled = false; }
      return;
    }
    try {
      const ext = /\.(mp4|m4v|mov|ogv|webm)$/i.exec(video.name)?.[1];
      const filename = ext ? videoFilename(name.value.trim() || video.title, video.height, "", ext) : undefined;
      const queue = await queueReady;
      const prior = queue.downloadStatus(video.url);
      if (prior === 'active') { statusLine.textContent=mediaText('alreadyQueued'); return; }
      if (prior === 'saved' && !confirm(mediaText('repeatVideo'))) return;
      queue.queueDirect(video.url, filename, name.value.trim() || video.title || video.name, video.pageURL, !!document.querySelector('#ask-folder')?.checked);
    } catch (error) {
      statusLine.textContent = mediaErrorText(error);
      mediaErrorActions(row,{code:error?.mediaCode||'unexpected',pageURL:video.pageURL,retry:()=>save.onclick()});
    }
    finally { save.disabled = false; }
  };
  row.append(save);
  container.append(row);
}

function display(frames) {
  const unique = new Map();
  const results = frames.map(frame => frame.result).filter(Boolean);
  const unknownPlayer = results.some(result => result.playingWithoutSource);
  for (const video of results.flatMap(result => result.videos)) {
    const previous = unique.get(video.url);
    if (!previous || video.playing || (!previous.playing && !previous.seconds && video.seconds)) unique.set(video.url, video);
  }
  const all = [...unique.values()];
  const videos = all.filter(video => !video.fragment);
  statusLine.classList.toggle('vf-empty', !videos.length && !all.length);
  const playing = videos.filter(video => video.playing);
  const main = !unknownPlayer && playing.length === 1 ? playing[0] : null;
  if (main) {
    statusLine.textContent = mediaText('playing');
    renderRow(main, list);
  } else {
    statusLine.textContent = videos.length ? mediaText('noSingle') : (all.length ? mediaText('fragments') : mediaText('noVideo'));
  }
  const rest = videos.filter(video => video !== main);
  if (rest.length) {
    more.querySelector('summary').textContent = mediaText('moreCount', {count:mediaNumber(rest.length)});
    for (const video of rest) renderRow(video, main ? alternatives : list);
    more.hidden = !main;
  }
}

let scanNumber = 0;
async function scan() {
  const request = ++scanNumber;
  scanButton.disabled = true;
  list.replaceChildren();
  alternatives.replaceChildren();
  more.open = false;
  more.hidden = true;
  statusLine.classList.remove('vf-empty');
  statusLine.textContent = mediaText('searching');
  try {
    const [tab] = await browser.tabs.query({active:true, windowId:await windowId});
    const frames = await browser.scripting.executeScript({target:{tabId:tab.id, allFrames:true}, func:findVideos});
    if (request === scanNumber) display(frames);
  } catch { if (request === scanNumber) statusLine.textContent = mediaText('scanHelp'); }
  finally { if (request === scanNumber) scanButton.disabled = false; }
}
scanButton.onclick = scan;
document.querySelector('#folder').onclick = () => browser.downloads.showDefaultFolder();

const windowId = browser.windows.getCurrent().then(win => win.id);
const queueReady = Promise.all([browser.runtime.getBackgroundPage(), windowId])
  .then(([background, id]) => background.getQueue(id));

async function attachQueue() {
  const queue = await queueReady;
  const source = queue.document.querySelector('main');
  const target = document.querySelector('main');
  // Keep the actual controls alive while a download continues with the sidebar closed.
  const controls = new WeakMap();
  function sync() {
    const active = document.activeElement;
    const focused = controls.get(active);
    const copy = document.importNode(source, true);
    const selectors = 'button, select, input, progress, a';
    const originals = source.querySelectorAll(selectors);
    copy.querySelectorAll(selectors).forEach((element, i) => {
      const original = originals[i];
      controls.set(element, original);
      if (element.tagName === 'INPUT') {
        element.value = original.value;
        element.oninput = () => { original.value = element.value; };
      } else if (element.tagName === 'SELECT') {
        element.selectedIndex = original.selectedIndex;
        element.onchange = () => {
          original.selectedIndex = element.selectedIndex;
          original.dispatchEvent(new Event('change'));
        };
      } else if (element.tagName === 'BUTTON') {
        element.onclick = async () => {
          const origin = original.dataset.audioOrigin;
          if (origin && !await requestServer(origin+'/*')) {
            statusLine.textContent = mediaText('audioAccess');
            return;
          }
          original.click();
        };
      }
    });
    target.replaceChildren(...copy.childNodes);
    if (focused) [...target.querySelectorAll(selectors)].find(el=>controls.get(el)===focused)?.focus({preventScroll:true});
  }
  const observer = new MutationObserver(sync);
  observer.observe(source, {subtree:true, childList:true, attributes:true, characterData:true});
  window.addEventListener('pagehide', () => observer.disconnect(), {once:true});
  sync();
}
attachQueue();
browser.tabs.onActivated.addListener(async info => { if (info.windowId === await windowId) scan(); });
browser.tabs.onUpdated.addListener(async (id, change, tab) => {
  if (tab.active && tab.windowId === await windowId && (change.url || change.status === 'complete')) scan();
});
browser.browserAction.onClicked.addListener(scan);
scan();
