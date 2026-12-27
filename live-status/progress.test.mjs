import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import worker,{channel,merge,signed} from './worker.mjs';
import fs from 'node:fs';
import vm from 'node:vm';
test('All channels, no unrelated timers or previews',()=>{
 for(const [k,v] of Object.entries({'windows-beta':'beta','linux-beta':'beta','build':'stable','feature-tests':'stable','flatpak':'stable','deb':'stable','status':null}))assert.equal(channel('.github/workflows/rosavio-'+k+'.yml','rosavio'),v);
 assert.equal(channel('.github/workflows/linux-preview.yml','pdf-digital'),null);
});
test('Authenticate exact bytes, fail closed',async()=>{
 const b=new TextEncoder().encode('abc'),k='fixture',sig='sha256='+createHmac('sha256',k).update(b).digest('hex');
 assert(await signed(k,b,sig));assert(!await signed(k,b.slice(1),sig));assert(!await signed(k,b,null));
 const env={HOOK_KEY:k,BOARD:{getByName:()=>({fetch:()=>assert.fail()})}};
 for(const path of ['github','dispatches','status'])assert([403,404].includes((await worker.fetch(new Request('https://example.test/'+path,{method:'POST',body:b}),env)).status));
});
test('Out of order and duplicate events cannot restart completed jobs or imply publication',()=>{
 const db={runs:{},releases:{}},run={id:1,path:'.github/workflows/rosavio-deb.yml',updated_at:'2026-01-01',status:'in_progress',name:'DEB'};
 const put=(x)=>merge(db,'rosavio','workflow_run',{...run,...x});
 put({});put({status:'queued'});assert.equal(db.runs.rosavio1.state,'in_progress');
 merge(db,'rosavio','workflow_job',{id:4,run_id:1,status:'in_progress',name:'deb',steps:[{name:'a',status:'completed',conclusion:'success'},{name:'b',status:'in_progress'},{name:'c',conclusion:'skipped'}]});
 const j=db.runs.rosavio1.jobs[4];assert.equal(j.done,1);assert.equal(j.total,2);
 put({status:'completed',conclusion:'success'});put({});assert.equal(db.runs.rosavio1.state,'completed');assert.deepEqual(db.releases,{});
 put({run_attempt:2});assert.equal(db.runs.rosavio1.state,'in_progress');
});
test('Published PDF versions never replaced by drafts, previews or older deliveries',()=>{
 const db={releases:{}},pub=x=>merge(db,'pdf-digital','release',{tag_name:'v1.112.0',published_at:'2026-12-24',...x});
 pub({draft:true});pub({prerelease:true});assert.deepEqual(db.releases,{});pub({});pub({tag_name:'v1.111.0',published_at:'2026-12-23'});assert.equal(db.releases.pdfW.tag,'v1.112.0');
});
test('Twenty complete sets of labels',()=>{
 const sets=vm.runInNewContext(fs.readFileSync(new URL('../docs/status/pulse-words.js',import.meta.url),'utf8')+';pulseWords');
 assert.equal(Object.keys(sets).length,20);for(const line of Object.values(sets))assert.equal(line.split('|').filter(Boolean).length,12);
});
