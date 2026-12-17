const fs=require('fs'),path=require('path');
module.exports=async(session,locale)=>{
 try{
  await session.command('Marionette:SetContext',{value:'chrome'});
  const url=await session.script(`const p=WebExtensionPolicy.getByID('medien@rosavio.local');if(!p?.active)throw Error('Built-in Video Finder inactive');return 'moz-extension://'+p.mozExtensionHostname+'/sidebar.html';`);
  if(typeof url!=='string')throw Error('Missing built-in sidebar URL');
  await session.command('Marionette:SetContext',{value:'content'});
  await session.command('WebDriver:Navigate',{url});
  const result=await session.script(`
   const keys=['downloadRetry','downloadOpenPage','pauseJob','resumeJob','alreadySaved','alreadyQueued','repeatVideo'];
   for(let i=0;i<100&&typeof mediaErrorActions!=='function';i++)await new Promise(r=>setTimeout(r,50));
   if(typeof mediaErrorActions!=='function')throw Error('Packaged error actions missing');
   const labels=keys.map(k=>browser.i18n.getMessage(k));if(labels.some(x=>!x))throw Error('Missing action translation');
   const host=document.createElement('section');document.body.append(host);
   let count=0,finish;
   mediaErrorActions(host,{code:'youtubeNetwork',pageURL:'https://example.org/neutral-video',retry:()=>{count++;return new Promise(r=>finish=r);}});
   const button=host.querySelector('button'),link=host.querySelector('a');
   if(button?.textContent!==labels[0]||link?.textContent!==labels[1]||link.href!=='https://example.org/neutral-video')throw Error('Action UI mismatch');
   button.click();button.click();if(count!==1||!button.disabled)throw Error('Duplicate retry');finish();
   for(const code of ['youtubeLogin','downloadBlocked','downloadRateLimited','downloadSecure','downloadToolsMissing']){
    host.replaceChildren();mediaErrorActions(host,{code,pageURL:'https://example.org/video',retry:()=>{throw Error('Forbidden retry');}});
    if(host.querySelector('button')||!host.querySelector('a'))throw Error('Wrong blocked action');
   }
   host.replaceChildren();mediaErrorActions(host,{code:'downloadBlocked',pageURL:'javascript:alert(1)'});
   if(host.querySelector('a'))throw Error('Unsafe page action');host.remove();
   return {passed:true,locale:browser.i18n.getUILanguage(),dir:document.documentElement.dir,labels};
  `);
  const messages=JSON.parse(fs.readFileSync(path.join(__dirname,'../media/_locales',locale.replaceAll('-','_'),'messages.json'),'utf8'));
  if(!result?.passed||result.locale!==locale||result.dir!==(['ar','he'].includes(locale)?'rtl':'ltr')||
   JSON.stringify(result.labels)!==JSON.stringify(['downloadRetry','downloadOpenPage','pauseJob','resumeJob','alreadySaved','alreadyQueued','repeatVideo'].map(k=>messages[k].message)))throw Error('Packaged error actions failed: '+locale+' '+JSON.stringify(result));
  return result;
 }finally{await session.command('Marionette:SetContext',{value:'chrome'});}
};
