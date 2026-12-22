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
