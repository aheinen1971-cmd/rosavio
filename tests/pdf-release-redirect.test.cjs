const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const src=require('node:fs').readFileSync(require.resolve('../scripts/check-workspace.cjs'),'utf8');
const wait=vm.runInNewContext(src.slice(src.indexOf('async function waitForPdfRelease'),src.indexOf('async function checkWorkspace'))+';waitForPdfRelease');
const base='https://github.com/aheinen1971-cmd/pdf-digital/releases/',tag=base+'tag/v1.108.0';
for(const [name,url,ok,reloads] of [['direct',tag,true,0],['slow',base+'latest',true,1],['stalled',base+'latest',false,1],['wrong host','https://example.org/',false,0],['bad tag',base+'tag/v1..',false,0],['duplicate',base+'latest',false,0]]){
 test('PDF link '+name,async()=>{
 let time=0,count=0;
 const home={linkedBrowser:{currentURI:{spec:'about:rosavio-home'}}};
 const target={linkedBrowser:{currentURI:{spec:url},reload(){count++;if(ok)this.currentURI.spec=tag}}};
 const gBrowser={tabs:[home,target],removeTab(tab){assert.equal(tab,target)}};
 if(name==='duplicate')gBrowser.tabs.push(target);
 const session={script:code=>vm.runInNewContext('(async()=>{'+code+'})()',{gBrowser,Date:{now:()=>time},setTimeout:f=>{time+=250;f()}})};
 if(ok)assert.equal(await wait(session),tag);
 else await assert.rejects(wait(session),/release did not open/);
 assert.equal(count,reloads);
 });
}

for(const scenario of ['lost click','second miss','existing tag','late blank','duplicate tag']){
 test('PDF link '+scenario,async()=>{
  let t=0,retries=0;
  const tab=(spec,id)=>({linkedBrowser:{currentURI:{spec},browserId:id}});
  const tabs=[tab('about:rosavio-home',1),tab(tag,2)];
  if(scenario==='late blank')tabs.push(tab('about:blank',3));
  if(scenario==='duplicate tag')tabs.push(tab(tag,3),tab(tag,4));
  const gBrowser={tabs,removeTab(x){assert.equal(x.linkedBrowser.browserId,3)}};
  const s={script:code=>vm.runInNewContext('(async()=>{'+code+'})()',{gBrowser,Date:{now:()=>t},setTimeout:f=>{t+=250;if(scenario==='late blank'&&t>20500)tabs[2].linkedBrowser.currentURI.spec=tag;f()}})};
  const result=wait(s,async()=>{retries++;if(scenario==='lost click')tabs.push(tab(tag,3))},[1,2]);
  if(['lost click','late blank'].includes(scenario))assert.equal(await result,tag);
  else await assert.rejects(result,/release did not open/);
  assert.equal(retries,['late blank','duplicate tag'].includes(scenario)?0:1);
 });
}

for(const scenario of ['background','redirect with background','stale','two release tabs','wrong host only']){
 test('PDF link isolates '+scenario,async()=>{
  let t=0,reloads=0;
  const tab=(spec,browserId)=>({linkedBrowser:{currentURI:{spec},browserId}});
  const tabs=[tab('about:rosavio-home',1),tab(tag,2),tab('https://www.mozilla.org/privacy/',3)];
  if(scenario!=='stale'&&scenario!=='wrong host only')tabs.push(tab(scenario==='redirect with background'?base+'latest':tag,4));
  if(scenario==='two release tabs')tabs.push(tab(base+'latest',5));
  if(scenario==='wrong host only')tabs.push(tab('https://example.org/releases/tag/v1.108.0',4));
  for(const x of tabs)x.linkedBrowser.reload=function(){reloads++;this.currentURI.spec=tag};
  const gBrowser={tabs,removeTab(x){assert.equal(x.linkedBrowser.browserId,4);tabs.splice(tabs.indexOf(x),1)}};
  const session={script:code=>vm.runInNewContext('(async()=>{'+code+'})()',{gBrowser,Date:{now:()=>t},setTimeout:f=>{t+=250;f()}})};
  const result=wait(session,()=>assert.fail('duplicate click'),[1,2]);
  if(scenario.endsWith('background')){
   assert.equal(await result,tag);assert.deepEqual(tabs.map(x=>x.linkedBrowser.browserId),[1,2,3]);
  }else await assert.rejects(result,/release did not open/);
  assert.equal(reloads,Number(scenario==='redirect with background'));
 });
}
