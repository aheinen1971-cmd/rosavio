import {liveResponse} from './status-live.mjs';
const ROOT = 'https://api.github.com/repos/aheinen1971-cmd/rosavio';
const WORKFLOW = 'rosavio-status.yml';
const GAP = 25 * 60 * 1000;
// Extra UTC trigger: 15 13,14 * * *. Only the Berlin 15:15 slot dispatches.
export function berlinSlot(ms) {
  return new Intl.DateTimeFormat('de-DE', {timeZone:'Europe/Berlin',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(ms) === '15:15';
}
export async function tick(env, fetcher = fetch, now = Date.now(), daily = false) {
  if (env.ENABLED !== 'true') return 'disabled';
  if (!env.GITHUB_STATUS_TOKEN) throw new Error('Missing status credential');
  async function api(path, method = 'GET', body) {
    const r = await fetcher(ROOT + path, {
      method, redirect: 'manual', signal: AbortSignal.timeout(15000),
      headers: {Authorization: 'Bearer ' + env.GITHUB_STATUS_TOKEN,
        Accept: 'application/vnd.github+json', 'User-Agent': 'rosavio-status-clock',
        'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json'},
      ...(body ? {body: JSON.stringify(body)} : {})
    });
    if (!r.ok) throw new Error('GitHub request failed: ' + r.status);
    return r.status === 204 ? null : r.json();
  }
  const runs = '/actions/workflows/' + WORKFLOW + '/runs?per_page=100&page=1';
  async function checkActive() {
    for (const status of ['queued', 'in_progress', 'waiting', 'pending', 'requested']) {
      const data = await api(runs + '&status=' + status);
      if (!Array.isArray(data.workflow_runs) || data.total_count !== 0 || data.workflow_runs.length) {
        if (data.workflow_runs?.length) return true;
        throw new Error('Invalid run list');
      }
    }
    return false;
  }
  if (await checkActive()) return 'active-run';
  const recent = await api(runs);
  if (!Array.isArray(recent.workflow_runs) || !recent.workflow_runs.length) throw new Error('Invalid run list');
  let latest = 0;
  for (const run of recent.workflow_runs) {
    if (run.status !== 'completed') return 'active-run';
    const time = Date.parse(run.created_at);
    if (!Number.isFinite(time)) throw new Error('Invalid run timestamp');
    latest = Math.max(latest, time);
  }
  if (!daily && now - latest < GAP) return 'recent-run';
  const file = await api('/contents/status.json?ref=rosavio-status-data');
  if (file.encoding !== 'base64' || typeof file.content !== 'string') throw new Error('Invalid status file');
  const raw = atob(file.content.replace(/\s/g, ''));
  const snapshot = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, c => c.charCodeAt(0))));
  const checked = Date.parse(snapshot.checkedAt);
  if (!Number.isFinite(checked) || checked > now + 60000) throw new Error('Invalid snapshot time');
  if (!daily && now - checked < GAP) return 'fresh-snapshot';
  if (env.DRY_RUN !== 'false') return 'would-dispatch-status';
  // Exactly one POST; never retry an ambiguous dispatch result.
  await api('/actions/workflows/' + WORKFLOW + '/dispatches', 'POST', daily ? {ref:'main',inputs:{berlin_check:true}} : {ref: 'main'});
  return 'dispatched-status';
}
export default {
  async fetch(request, env, ctx) { return liveResponse(request, env, ctx); },
  async scheduled(event, env, ctx) {
    const daily = event.cron === '15 13,14 * * *';
    if (daily && !berlinSlot(event.scheduledTime)) return;
    ctx.waitUntil(tick(env, fetch, Date.now(), daily).then(result => console.log(JSON.stringify({result}))).catch(error => {
      const message = String(error?.message || '');
      const safe = /^(Missing status credential|GitHub request failed: \d{3}|Invalid run list|Invalid run timestamp|Run pagination limit reached|Invalid status file|Invalid snapshot time)$/.test(message) ? message : 'Network or data error: ' + String(error?.name) + ': ' + message.replace(/github_pat_[A-Za-z0-9_]+/g, '[redacted]').slice(0, 160);
      console.error('Status clock stopped safely; no automatic retry. ' + safe);
      throw new Error('Status clock check failed');
    }));
  }
};


