// Private service binding only. The public route and scheduled handler stay untouched.
import {WorkerEntrypoint} from 'cloudflare:workers';
export {default} from '../scripts/cloudflare-status-clock.mjs';
export class ProgressReader extends WorkerEntrypoint {
 async read(repo,path){
  if(!['rosavio','pdf-digital'].includes(repo)||!(/^(releases\?per_page=30|actions\/runs\?per_page=40|actions\/runs\/[1-9]\d{0,15}(\/jobs\?per_page=100)?)$/.test(path)))throw Error('Unsupported request');
  const r=await fetch('https://api.github.com/repos/aheinen1971-cmd/'+repo+'/'+path,{
   method:'GET',redirect:'manual',signal:AbortSignal.timeout(7000),
   headers:{Authorization:'Bearer '+this.env.GITHUB_STATUS_TOKEN,Accept:'application/vnd.github+json','User-Agent':'rosavio-public-status','X-GitHub-Api-Version':'2022-11-28'}});
  if(!r.ok)throw Error('GitHub unavailable');
  const data=await r.json();
  if(Array.isArray(data))return data.map(({id,tag_name,draft,prerelease,published_at})=>({id,tag_name,draft,prerelease,published_at}));
  if(data.jobs)return {jobs:data.jobs.map(({id,name,run_id,run_attempt,status,conclusion,steps})=>({id,name,run_id,run_attempt,status,conclusion,steps}))};
  function run({id,name,path,run_attempt,status,conclusion,updated_at}){return {id,name,path,run_attempt,status,conclusion,updated_at}}
  return data.workflow_runs?{workflow_runs:data.workflow_runs.map(run)}:run(data);
 }
}
