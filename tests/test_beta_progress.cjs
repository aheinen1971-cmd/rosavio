const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const env={document:{dispatchEvent(){}},Event};
const api=vm.runInNewContext(fs.readFileSync(__dirname+'/../docs/status/beta-progress.js','utf8')+';betaProgress',env);
const words=vm.runInNewContext(fs.readFileSync(__dirname+'/../docs/status/pulse-words.js','utf8')+';pulseWords');
const languages=Object.keys(words);assert.equal(languages.length,20);
for(const lang of languages)for(const platform of ['windows','linux']){
 for(let n=0;n<=7;n++){
  const steps=Array.from({length:7},(_,i)=>i<n?'success':i===n?'in_progress':'waiting');
  const info=api.describe(lang,platform,steps);
  assert.equal(info.percent,[0,14,28,42,57,71,85,100][n]);
  assert.equal(info.phase.includes((n+1)+'/7'),n<7);
  assert.equal(info.names.length,7);
  assert(info.names.every(Boolean));
  if(lang!=='en')assert.notEqual(info.names[1],'Build browser');
  if(n<7){
   steps[n]='failure';assert.equal(api.describe(lang,platform,steps).percent,info.percent);
   steps[n]='skipped';assert.equal(api.describe(lang,platform,steps).phase,'');
  }
  const ref={id:123,run_attempt:2,status:'in_progress'};
  api.set(platform,ref,info);
  const event={id:123,attempt:2,state:'in_progress'};
  assert.equal(api.get(event),info);
  for(const mod of [{id:124},{attempt:1},{state:'completed'}])assert(!api.get({...event,...mod}));
  api.set(platform,null);assert(!api.get(event));
 }
}
console.log('PASS 20 locales × 2 platforms × 8 milestones, failed/skipped steps, stale run IDs, attempts and states');
