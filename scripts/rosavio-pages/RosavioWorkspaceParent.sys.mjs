// Local workspace data: no URLs, paths or preference names are accepted as commands.
import { PrivateBrowsingUtils } from 'resource://gre/modules/PrivateBrowsingUtils.sys.mjs';

const LIMIT = 100000;
let pending = Promise.resolve();
function cleanPlace(place) {
  if (!place || typeof place.url !== 'string' || place.url.length > 8192 ||
      typeof place.quote !== 'string' || !place.quote.trim() || place.quote.length > 1200) {
    throw Error('Invalid reading place');
  }
  const url = new URL(place.url);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
      !url.hash.includes(':~:text=')) throw Error('Invalid reading URL');
  const position=place.position;
  return {url:url.href, quote:place.quote,...(Number.isInteger(position)&&position>=0&&position<=100?{position}:{})};
}
function cleanTrail(trail) {
  if (!trail || typeof trail.name !== 'string' || trail.name.length > 80 ||
      !Array.isArray(trail.steps) || !trail.steps.length || trail.steps.length > 30 ||
      !Number.isInteger(trail.current) || trail.current < 0 || trail.current >= trail.steps.length) {
    throw Error('Invalid rose path');
  }
  const steps = trail.steps.map(step => {
    const place = cleanPlace(step);
    if (typeof step.note !== 'string' || step.note.length > 700) throw Error('Invalid step note');
    return {...place, note:step.note};
  });
  if (new Set(steps.map(step => step.url)).size !== steps.length) throw Error('Duplicate rose path step');
  return {name:trail.name.trim(), current:trail.current, steps};
}
function enqueue(action) {
  const task = pending.then(action);
  pending = task.catch(() => {});
  return task;
}
async function write(file, data) {
  const {trash,...workspace}=data;
  const bytes=value=>new TextEncoder().encode(JSON.stringify(value)).length;
  if (bytes(workspace)>1024*1024 || bytes(data)>6*1024*1024) throw Error('Workspace full');
  await IOUtils.writeJSON(file, data, {tmpPath:file+'.tmp', backupFile:file+'.bak'});
}
function clean(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data) ||
      Object.keys(data).some(k => !['revision', 'notes', 'links', 'places', 'trail', 'trash'].includes(k)) ||
      !Number.isSafeInteger(data.revision) || data.revision < 0 ||
      typeof data.notes !== 'string' || data.notes.length > LIMIT ||
      !Array.isArray(data.links) || data.links.length > 24) throw Error('Invalid workspace data');
  if (data.places !== undefined && (!Array.isArray(data.places) || data.places.length > 30)) throw Error('Invalid reading places');
  if (data.trash !== undefined && (!Array.isArray(data.trash) || data.trash.length > 5)) throw Error('Invalid trash');
  return { ...(data.trash?.length ? {trash:data.trash.map(cleanTrail)} : {}), ...(data.trail === undefined ? {} : {trail:cleanTrail(data.trail)}), ...(data.places?.length ? {places:data.places.map(cleanPlace)} : {}), revision: data.revision, notes: data.notes, links: data.links.map(item => {
    if (!item || Object.keys(item).some(k => !['title','url'].includes(k)) ||
        typeof item.title !== 'string' || !item.title.trim() || item.title.length > 100 ||
        typeof item.url !== 'string' || item.url.length > 4096) throw Error('Invalid shortcut');
    const url = new URL(item.url);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) throw Error('Invalid shortcut URL');
    return {title:item.title.trim(), url:url.href};
  })};
}
async function read(file) {
  if (!await IOUtils.exists(file)) return {revision:0, notes:'', links:[]};
  const info = await IOUtils.stat(file);
  if (info.size > 6 * 1024 * 1024) throw Error('Workspace file too large');
  return clean(await IOUtils.readJSON(file));
}
export class RosavioWorkspaceParent extends JSWindowActorParent {
  static addPlace(win, place) {
    if (!win || PrivateBrowsingUtils.isWindowPrivate(win)) throw Error('Workspace unavailable in private windows');
    const entry = cleanPlace(place);
    const file = PathUtils.join(PathUtils.profileDir, 'rosavio-workspace.json');
    return enqueue(async () => {
      const data = await read(file);
      const places = data.places || [];
      if (places.some(item => item.url === entry.url && item.quote === entry.quote)) return;
      if (places.length >= 30) throw Error('Workspace full');
      data.places = [entry, ...places];
      data.revision++;
      await write(file, data);
    });
  }
  receiveMessage(message) {
    if (message.name === "RosavioWorkspace:Polar") {
      const bc = this.browsingContext;
      const win = bc.top.embedderElement?.documentGlobal;
      if (!win || bc.parent || bc.currentWindowGlobal !== this.manager ||
          this.manager.documentURI?.spec !== "about:rosavio-home" ||
          PrivateBrowsingUtils.isWindowPrivate(win)) return {};
      const key = "rosavio.beta.polar.home";
      const fields = {theme:2, first:2, glow:100, motion:null, welcomed:null};
      const state = {};
      function merge(input) {
        for (const [k,max] of Object.entries(fields)) {
          const value = input?.[k];
          if (max === null ? typeof value === "boolean" :
              Number.isInteger(value) && value >= 0 && value <= max) state[k] = value;
        }
      }
      try { merge(JSON.parse(Services.prefs.getStringPref(key,"{}"))); } catch {}
      if (message.data != null) {
        merge(message.data);
        Services.prefs.setStringPref(key,JSON.stringify(state));
      }
      return state;
    }
    if (!['about:rosavio-notes','about:rosavio-home'].includes(this.manager.documentURI?.spec) ||
        this.browsingContext.parent || !['RosavioWorkspace:Read','RosavioWorkspace:Save'].includes(message.name)) {
      throw Error('Workspace request denied');
    }
    const win = this.browsingContext.top.embedderElement?.documentGlobal;
    if (!win || PrivateBrowsingUtils.isWindowPrivate(win)) throw Error('Workspace unavailable in private windows');
    const file = PathUtils.join(PathUtils.profileDir, 'rosavio-workspace.json');
    // Serialize reads/writes across tabs; reject stale edits instead of overwriting.
    return enqueue(async () => {
      const current = await read(file);
      const includeHistory = message.data?.includeHistory === true;
      const historyFile = file + '.trails';
      let history = [];
      let historyError = false;
      try {
       if (await IOUtils.exists(historyFile)) {
        if ((await IOUtils.stat(historyFile)).size > 5 * 1024 * 1024) throw Error('History too large');
        const entries = await IOUtils.readJSON(historyFile);
        if (!Array.isArray(entries) || entries.length > 5) throw Error('Invalid history');
        history = entries.map(({at,trail}) => {
          if (!Number.isSafeInteger(at) || !Number.isFinite(new Date(at).getTime())) throw Error('Invalid time');
          return {at,trail:cleanTrail(trail)};
        });
      }
      } catch {
        historyError = true;
      }
      const result = value => includeHistory ? {...value, history, historyError} : value;
      if (message.name === 'RosavioWorkspace:Read') return result(current);
      const next = clean(includeHistory ? message.data.workspace : message.data);
      if (next.revision !== current.revision) throw Error('Workspace changed in another tab');
      next.revision++;
      if (current.trail && JSON.stringify(current.trail) !== JSON.stringify(next.trail)) {
        if (historyError) throw Error('Cannot preserve previous trail');
        history = [{at:Date.now(),trail:current.trail}, ...history.filter(entry =>
          JSON.stringify(entry.trail) !== JSON.stringify(current.trail))].slice(0,5);
        await IOUtils.writeJSON(historyFile, history, {tmpPath:historyFile+'.tmp'});
      }
      await write(file, next);
      return result(next);
    });
  }
}
