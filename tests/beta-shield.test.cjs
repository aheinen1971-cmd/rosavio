const fs=require('node:fs'),vm=require('node:vm'),test=require('node:test'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(require('node:path').join(__dirname,'..',f),'utf8');
test('protection, help, memory and timeline in all shipped languages',()=>{
 const labels=JSON.parse(read('beta/control/beta-library.js').match(/const words = (\{[^;]*?\});/s)[1]);
 assert.deepEqual(Object.keys(labels),JSON.parse(read('scripts/requested-languages.json')).locales);
 for(const row of Object.values(labels)){
   assert.equal(row.split('|').length,7);
   assert(row.split('|').every(x=>x.trim()&&!x.includes('\uFFFD')));
 }
});
const queue=read('media/queue.js');
async function scenario(error,canResume=true,cancel=false,success=false,paused=false){
 const buttons=[],waits=[],ids=[];
 const downloads={
  search:async({id})=>{assert.equal(id,47);return [success&&ids.length?{state:'complete'}:{state:'interrupted',canResume,error,paused}]},
  cancel:async()=>{},resume:async id=>ids.push(id)
 };
 const ctx={document:{createElement(tag){const item={append(){},remove(){}};if(tag==='button')buttons.push(item);return item},querySelector(){return {append(){}}}},
 browser:{downloads},mediaText:x=>x,mediaDownloadError:()=>({}),mediaErrorActions(){},savedActions(){},rememberVideo(){},
 setTimeout(fn,ms){waits.push(ms);if(cancel)buttons[1].onclick();fn()}};
 vm.runInNewContext(queue.slice(queue.indexOf('function directResumable')),ctx);
 await ctx.trackDirect(47,'test','https://example.org','https://example.org/a',true);
 return [ids,waits];
}
test('direct retry bound and original id',async()=>assert.deepEqual(await scenario('NETWORK_FAILED'),[[47,47,47],[2000,5000,10000]]));
test('successful resume stops retrying',async()=>assert.deepEqual(await scenario('NETWORK_TIMEOUT',true,false,true),[[47],[2000]]));
test('cancel during delay',async()=>assert.deepEqual(await scenario('NETWORK_DISCONNECTED',true,true),[[],[2000]]));
for(const [e,can,paused] of [['USER_CANCELED',true],['FILE_NO_SPACE',true],['NETWORK_FAILED',false],['NETWORK_TIMEOUT',true,true]])
 test('no automatic retry '+e,async()=>assert.deepEqual(await scenario(e,can,false,false,paused),[[],[]]));
