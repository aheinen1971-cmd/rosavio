// Fixed read-only public status endpoint. Never accept paths, tokens or dispatches from callers.
const API = 'https://api.github.com/repos/aheinen1971-cmd/rosavio';
export const PHASES = {
 Windows:['Reserve release tag before the long build','Build German Rosavio from verified stable Firefox source','Verify, sign and test native update','Publish and test public update with rollback on failure'],
 Linux:['Reserve release tag before the long build','Prepare standard Linux runner','Build two genuine Linux versions and verify all twenty languages','Sign and test the local native update','Prepare the previous public Linux baseline','Verify public update, actual desktop launch and colored icons'],
 Flatpak:['Verify delayed dispatch discovery and correlation safeguards','Build only newer tested Linux versions and verify full public Flatpak delivery']
};
const WORKFLOWS = {Windows:'rosavio-build.yml',Linux:'rosavio-linux-automatic.yml',Flatpak:'rosavio-flatpak-automatic.yml'};
const waiting = new Set(['queued','waiting','pending','requested']);
const failed = new Set(['failure','timed_out','cancelled','action_required','startup_failure','stale']);
export function applyJob(row, job, run, bound) {
 const next = structuredClone(row);
 next.liveRun = run.id;
 next.url = 'https://github.com/aheinen1971-cmd/rosavio/actions/runs/' + run.id;
 // Pre-reservation checks are visible, but never attributed to a version without a reserved tag.
 if (!bound) {next.liveStage='checking';next.state='yellow';next.progress={percent:null,note:'Fortschritt nicht überprüfbar'};next.liveActive=run.status==='in_progress';return next;}
 const steps = job?.steps || [];
 const names = PHASES[row.label];
 const stages = names.map(name => {const s=steps.find(s=>s.name===name);return s?.conclusion || s?.status || 'unknown';});
 const done = stages.filter(s=>s==='success').length;
 const completeShape=names.every(name=>steps.some(s=>s.name===name));
 next.progress={percent:completeShape?Math.min(99,Math.floor(done*100/names.length)):null,note:completeShape?`${done} von ${names.length} Phasen abgeschlossen`:'Fortschritt nicht überprüfbar',steps:stages};
 const active=steps.find(s=>s.status==='in_progress');
 if(active?.started_at)next.progress.startedAt=active.started_at;
 const status=job?.status||run.status, conclusion=job?.conclusion||run.conclusion;
 next.liveActive=status==='in_progress';
 next.state=failed.has(conclusion)?'red':'yellow';
 if(failed.has(conclusion))next.liveStage='failed';
 else if(waiting.has(status))next.liveStage='queued';
 else if(status==='completed')next.liveStage='verifying';
 else if(active && /build.*browser|build.*rosavio|build.*linux versions/i.test(active.name))next.liveStage='building';
 else if(active && /verify|test|sign|publish/i.test(active.name))next.liveStage='testing';
 else next.liveStage='preparing';
 delete next.awaiting;
 return next;
}
export async function collectLive(env, fetcher=fetch, now=Date.now()) {
 if(!env.GITHUB_STATUS_TOKEN)throw Error('Missing credential');
 const get=async path=>{
  const response=await fetcher(API+path,{method:'GET',redirect:'manual',signal:AbortSignal.timeout(12000),headers:{Authorization:'Bearer '+env.GITHUB_STATUS_TOKEN,Accept:'application/vnd.github+json','User-Agent':'rosavio-public-status','X-GitHub-Api-Version':'2022-11-28'}});
  if(!response.ok)throw Error('GitHub unavailable');
  return response.json();
 };
 const file=await get('/contents/status.json?ref=rosavio-status-data');
 if(file.encoding!=='base64'||typeof file.content!=='string')throw Error('Invalid snapshot');
 const raw=atob(file.content.replace(/\s/g,''));
 const snapshot=JSON.parse(new TextDecoder().decode(Uint8Array.from(raw,c=>c.charCodeAt(0))));
 if(snapshot.schema!==1||!Array.isArray(snapshot.rows)||snapshot.rows.length>30||!Number.isFinite(Date.parse(snapshot.checkedAt))||Date.parse(snapshot.checkedAt)>now+60000)throw Error('Invalid snapshot');
 const target=snapshot.upstream;
 if(!/^\d+(\.\d+)+$/.test(target))throw Error('Invalid version');
 const refs=await get('/git/matching-refs/tags/v'+target+'-rosavio');
 if(!Array.isArray(refs))throw Error('Invalid tags');
 // Workflow-filtered lists may lag behind the repository list. Merge both,
 // retaining the exact workflow/branch/repository guards below.
 const recent=await get('/actions/runs?per_page=100');
 if(!Array.isArray(recent.workflow_runs))throw Error('Invalid recent runs');
 const results=await Promise.all(Object.entries(WORKFLOWS).map(async([label,workflow])=>{
  const original=snapshot.rows.find(r=>r.label===label);
  if(!original)throw Error('Missing platform');
  // Bounded newest attempts. Old or unrelated jobs never supply target-version percentages.
  const list=await get('/actions/workflows/'+workflow+'/runs?branch=main&per_page=10');
  if(!Array.isArray(list.workflow_runs))throw Error('Invalid runs');
  const suffix=label==='Windows'?'':label==='Linux'?'-linux-x64':null;
  const ids=new Set(refs.filter(r=>suffix!==null && r.ref.startsWith('refs/tags/v'+target+'-rosavio'+suffix+'.')).map(r=>Number(r.ref.split('.').at(-1))));
  const floor=Number(original.available?.build||0);
  const merged=new Map(list.workflow_runs.map(r=>[r.id,r]));
  for(const r of recent.workflow_runs)if(r.path==='.github/workflows/'+workflow)merged.set(r.id,r);
  for(const run of [...merged.values()].sort((a,b)=>b.id-a.id)){
   if(run.head_branch!=='main'||run.head_repository?.full_name!=='aheinen1971-cmd/rosavio')continue;
   if(!Number.isSafeInteger(run.id)||run.id<=floor)continue;
   let bound=ids.has(run.id);
   if(label==='Flatpak')bound=(run.status!=='completed'||(!original.awaiting&&original.state!=='green'&&original.url?.endsWith('/'+run.id)));
   if(!bound && run.status==='completed')continue;
   const data=await get('/actions/runs/'+run.id+'/jobs?per_page=100');
   if(!Array.isArray(data.jobs)||data.total_count>100)throw Error('Incomplete jobs');
   const job=data.jobs.find(j=>j.name===(label==='Flatpak'?'update':'release'));
   if(!job || job.conclusion==='skipped')continue;
   if(job.status==='completed' && PHASES[label].slice(-2).every(name=>job.steps?.some(s=>s.name===name&&s.conclusion==='skipped')))continue;
   // A verified, newer saved publication wins over old workflow completion metadata.
   if(original.state==='green' && run.status==='completed' && Date.parse(run.updated_at)<=Date.parse(snapshot.checkedAt))continue;
   return applyJob(original,job,run,bound);
  }
  const next=structuredClone(original);
  next.liveActive=false;
  next.liveStage=original.state==='green'?'published':original.state==='red'?'failed':original.state==='gray'?'unknown':label==='Flatpak'?'dependency':'notStarted';
  return next;
 }));
 snapshot.rows=snapshot.rows.map(r=>results.find(l=>l.label===r.label)||r);
 // Preserve evidence time for releases/download counts; this timestamp covers only job reads.
 snapshot.liveCheckedAt=new Date(now).toISOString();
 return snapshot;
}
let inFlight=null;
export async function liveResponse(request,env,ctx,cache=globalThis.caches?.default,fetcher=fetch) {
 const url=new URL(request.url);
 if(url.pathname!=='/status'||url.search)return new Response('Not found',{status:404});
 if(request.method!=='GET')return new Response('Method not allowed',{status:405,headers:{Allow:'GET'}});
 const key=new Request(url.origin+'/status');
 const cached=cache&&await cache.match(key);
 if(cached)return cached;
 if(!inFlight)inFlight=collectLive(env,fetcher).then(data=>new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'public, max-age=45','Access-Control-Allow-Origin':'*','X-Content-Type-Options':'nosniff'}})).finally(()=>{inFlight=null;});
 try {const response=await inFlight;if(cache)await cache.put(key,response.clone());return response.clone();}
 catch {return new Response(JSON.stringify({error:'Status temporarily unavailable'}),{status:503,headers:{'Content-Type':'application/json','Cache-Control':'no-store','Access-Control-Allow-Origin':'*','Retry-After':'60'}});}
}
