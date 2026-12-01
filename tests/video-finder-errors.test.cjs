const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'../media');
for(const locale of require('../scripts/requested-languages.json').locales)test('download errors localized and actionable: '+locale,async()=>{
 const messages=JSON.parse(fs.readFileSync(path.join(root,'_locales',locale.replaceAll('-','_'),'messages.json'),'utf8'));
 const document={documentElement:{},querySelectorAll:()=>[]};
 const listeners=new Set();let file={id:1,state:'interrupted',error:'FILE_NO_SPACE'};
 const browser={i18n:{getUILanguage:()=>locale,getMessage:key=>messages[key]?.message||''},downloads:{onChanged:{addListener:f=>listeners.add(f),removeListener:f=>listeners.delete(f)},search:async()=>[file]}};
 const ctx=vm.createContext({browser,document,Intl,URL,console});
 for(const name of ['l10n.js','hls.js','queue.js'])vm.runInContext(fs.readFileSync(path.join(root,name),'utf8'),ctx);
 for(const [reason,key] of Object.entries({FILE_NO_SPACE:'downloadDiskFull',FILE_ACCESS_DENIED:'downloadSaveDenied',NETWORK_DISCONNECTED:'youtubeNetwork',SERVER_FORBIDDEN:'downloadBlocked',SERVER_CERT_PROBLEM:'downloadSecure',SERVER_BAD_CONTENT:'downloadIncomplete',USER_CANCELED:'cancelled',unknown:'interrupted'})){
  assert.equal(ctx.mediaDownloadError(reason).message,messages[key].message);
 }
 for(const [status,key] of [[403,'downloadBlocked'],[429,'downloadRateLimited'],[503,'youtubeNetwork']]){
  await assert.rejects(ctx.readList('https://example.org/video',async()=>({ok:false,status})),e=>e.message===messages[key].message);
 }
 await assert.rejects(ctx.waitForFile(1),e=>e.message===messages.downloadDiskFull.message);assert.equal(listeners.size,0);
 file={id:1,state:'in_progress'};const wait=ctx.waitForFile(1);await Promise.resolve();
 file={id:1,state:'interrupted',error:'FILE_ACCESS_DENIED'};
 for(const fn of listeners)fn({id:1,state:{current:'interrupted'}});
 await assert.rejects(wait,e=>e.message===messages.downloadSaveDenied.message);assert.equal(listeners.size,0);
 assert.equal(ctx.mediaErrorText(new Error('Failed to fetch')),messages.youtubeNetwork.message);
 assert.equal(ctx.mediaErrorText(new Error('secret URL/token')),messages.unexpected.message);
});
