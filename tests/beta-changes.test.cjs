const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=file=>fs.readFileSync('docs/beta/'+file+'.js','utf8');
const hub=source('hub'),section=hub.slice(hub.indexOf('const changeCache='),hub.indexOf('function render(){'));
const ctx={AbortSignal,render(){},document:{}};
vm.runInNewContext(source('changes')+'\n'+section+'\nglobalThis.out={betaChanges,changeCache,loadChanges}',ctx);
const {betaChanges,changeCache,loadChanges}=ctx.out;
test('every mapped release has twenty localized explanations',()=>{
 const rows=Object.values(betaChanges.texts);
 assert.equal(rows.length,20);
 for(const platform of ['windows','linux'])for(const [sha,i] of Object.entries(betaChanges[platform])){
  assert.match(sha,/^[a-f0-9]{40}$/);assert(i>0);
  for(const row of rows)assert(row[0]&&row[i]?.length>40);
 }
});
test('load the exact release only, skip absent and incomplete translations',async()=>{
 const sha='a'.repeat(40),pub={sha},c={key:'linux',pub};
 const data={};let last;
 ctx.fetch=async url=>{last=url;return {ok:true,text:async()=>JSON.stringify(data)}};
 await loadChanges(c,null);assert.equal(last,undefined);
 await loadChanges(c,pub);assert.equal(changeCache.size,0);
 for(const [key,row] of Object.entries(betaChanges.texts))data[({en:'en-US',es:'es-ES'})[key]||key]=[row[0],row[3]];
 await loadChanges(c,pub);
 assert(last.endsWith('/'+sha+'/beta/control/changes.json'));
 assert.equal(changeCache.get(sha).he,betaChanges.texts.he[3]);
 assert.equal(changeCache.get(sha).en,betaChanges.texts.en[3]);
});
