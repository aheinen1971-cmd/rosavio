/* Extension pages only: page scanning stays self-contained and unprivileged. */
function mediaText(key, values = {}) {
  const message = browser.i18n.getMessage(key);
  if (!message) throw new Error('Missing media translation: ' + key);
  return message.replace(/\{([a-z]+)\}/g, (token, name) =>
    Object.hasOwn(values, name) ? String(values[name]) : token);
}
const mediaLocale = browser.i18n.getUILanguage();
function mediaNumber(value, options) {
  return new Intl.NumberFormat(mediaLocale, options).format(value);
}
function mediaError(key, values) {
  if (['playlistHttp','serverHttp'].includes(key)) {
    if ([401,403].includes(values?.status)) key = 'downloadBlocked';
    else if (values?.status === 429) key = 'downloadRateLimited';
    else if ([408,500,502,503,504].includes(values?.status)) key = 'youtubeNetwork';
  }
  const error = new Error(mediaText(key, values));
  error.mediaLocalized = true;
  error.mediaCode = key;
  return error;
}
function mediaRetryAllowed(code) {
  return ['youtubeNetwork','youtubeDisconnected','youtubeQualityChanged','downloadDiskFull',
    'downloadSaveDenied','downloadIncomplete','interrupted','unexpected','youtubeFailed'].includes(code);
}
function mediaPageURL(value) {
  try { const u=new URL(value);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password ? u.href : null; }
  catch { return null; }
}
function mediaErrorActions(container, {code, pageURL, retry, retryLabel}) {
  const box=document.createElement('div');box.className='error-actions';
  if(retry&&mediaRetryAllowed(code)) {
    const button=document.createElement('button');button.textContent=retryLabel || mediaText('downloadRetry');
    button.onclick=async()=>{if(button.disabled)return;button.disabled=true;try{await retry();}catch{button.disabled=false;}};
    box.append(button);
  }
  const url=mediaPageURL(pageURL);
  if(url){const link=document.createElement('a');link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=mediaText('downloadOpenPage');box.append(link);}
  container.append(box);return box;
}
function mediaErrorText(error) {
  // Third-party and platform exception text is not under our translation control.
  if (error?.mediaLocalized) return error.message;
  if (/^(NetworkError when attempting to fetch resource\.?|Failed to fetch|Load failed)$/i.test(error?.message || '')) return mediaText('youtubeNetwork');
  return mediaText('unexpected');
}
function mediaDownloadError(reason) {
  const keys = {FILE_NO_SPACE:'downloadDiskFull',FILE_ACCESS_DENIED:'downloadSaveDenied',
    FILE_NAME_TOO_LONG:'downloadSaveDenied',FILE_READ_ONLY:'downloadSaveDenied',
    NETWORK_FAILED:'youtubeNetwork',NETWORK_TIMEOUT:'youtubeNetwork',NETWORK_DISCONNECTED:'youtubeNetwork',
    SERVER_FORBIDDEN:'downloadBlocked',SERVER_UNAUTHORIZED:'downloadBlocked',
    SERVER_CERT_PROBLEM:'downloadSecure',SERVER_BAD_CONTENT:'downloadIncomplete',
    FILE_TOO_SHORT:'downloadIncomplete',USER_CANCELED:'cancelled'};
  return mediaError(keys[reason] || 'interrupted');
}
function localizeMediaPage(root = document) {
  if (root === document) {
    document.documentElement.lang = mediaLocale;
    document.documentElement.dir = /^(ar|he)(-|$)/i.test(mediaLocale) ? 'rtl' : 'ltr';
  }
  for (const element of root.querySelectorAll('[data-i18n]')) {
    element.textContent = mediaText(element.dataset.i18n);
  }
  for (const element of root.querySelectorAll('[data-i18n-label]')) {
    element.setAttribute('aria-label', mediaText(element.dataset.i18nLabel));
  }
  for (const template of root.querySelectorAll('template')) localizeMediaPage(template.content);
}
localizeMediaPage();
