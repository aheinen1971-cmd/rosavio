import assert from 'node:assert/strict';
import worker, {tick,berlinSlot} from '../scripts/cloudflare-status-clock.mjs';
const now = Date.now(), old = new Date(now-3600000).toISOString();
const env = {ENABLED:'true', GITHUB_STATUS_TOKEN:'test-only', DRY_RUN:'false'};
async function run(name, options, expected, error=false) {
  const calls=[];
  const fetcher=async(url, init)=>{
    calls.push({url,init});
    assert.equal(init.redirect,'manual');
    if(options.redirect) return new Response(null,{status:302,headers:{Location:'https://example.invalid/'}});
    if(options.fail) return new Response('',{status:503});
    if(init.method==='POST') {
      assert.equal(url,'https://api.github.com/repos/aheinen1971-cmd/rosavio/actions/workflows/rosavio-status.yml/dispatches');
      assert.deepEqual(JSON.parse(init.body),options.daily?{ref:'main',inputs:{berlin_check:true}}:{ref:'main'});
      if(options.ambiguous)throw new Error('timeout');
      return new Response(null,{status:204});
    }
    if(url.includes('/runs?')) {
      const status=new URL(url).searchParams.get('status');
      const all=options.runs??[{status:'completed',created_at:old}];
      const matches=status?all.filter(r=>r.status===status):all;
      if(status===options.broken)return Response.json({total_count:1,workflow_runs:[]});
      return Response.json({total_count:matches.length,workflow_runs:matches.slice(0,100)});
    }
    return Response.json({encoding:'base64',content:btoa(JSON.stringify({checkedAt:options.checked??old}))});
  };
  if(error)await assert.rejects(tick({...env,...options.env},fetcher,now,options.daily));
  else assert.equal(await tick({...env,...options.env},fetcher,now,options.daily),expected);
  assert.equal(calls.filter(c=>c.init.method==='POST').length, options.posts??0);
  console.log('PASS '+name);
}
await run('disabled',{env:{ENABLED:'false'}},'disabled');
await run('missing credential',{env:{GITHUB_STATUS_TOKEN:''}},null,true);
for(const status of ['queued','in_progress','waiting','pending','requested'])await run(status,{runs:[{status,created_at:old}]},'active-run');
await run('recent run',{runs:[{status:'completed',created_at:new Date(now-60000).toISOString()}]},'recent-run');
await run('fresh snapshot',{checked:new Date(now-60000).toISOString()},'fresh-snapshot');
await run('bad date',{checked:'bad'},null,true);
await run('future date',{checked:new Date(now+3600000).toISOString()},null,true);
await run('API failure',{fail:true},null,true);
await run('redirect never follows credential',{redirect:true},null,true);
await run('dry run',{env:{DRY_RUN:'true'}},'would-dispatch-status');
await run('one status dispatch',{posts:1},'dispatched-status');
await run('no POST retry',{ambiguous:true,posts:1},null,true);
const history=Array.from({length:3019},()=>({status:'completed',created_at:old}));
await run('3019 completed',{runs:history,posts:1},'dispatched-status');
await run('large history',{runs:Array(100000).fill(history[0]),posts:1},'dispatched-status');
for(const status of ['queued','pending','requested','waiting','in_progress']){
  await run('old '+status,{runs:[...history,{status,created_at:old}]},'active-run');
  await run('incomplete '+status,{broken:status},null,true);
}
await run('empty history',{runs:[]},null,true);
await run('invalid run time fails closed',{runs:[{status:'completed',created_at:'invalid'}]},null,true);
assert.equal((await worker.fetch(new Request('https://example.test/'),env,{})).status,404);
console.log('PASS public HTTP cannot trigger a run');

for (const [date,hour] of [['2026-03-28',14],['2026-03-29',13],['2026-10-24',13],['2026-10-25',14]]) {
  for (const h of [13,14]) assert.equal(berlinSlot(Date.parse(date+'T'+h+':15:00Z')), h===hour);
}
await run('daily with fresh snapshot',{daily:true,posts:1,checked:new Date(now-60000).toISOString(),runs:[{status:'completed',created_at:new Date(now-60000).toISOString()}]},'dispatched-status');
await run('daily active',{daily:true,runs:[{status:'in_progress'}]},'active-run');
