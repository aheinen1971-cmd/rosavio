// Apply the selected channel before first paint. Only explicit choices persist.
'use strict';
const statusAppearance = (() => {
 const root = document.documentElement;
 const key = project => project === 'beta' ? 'rose-mode-beta' : 'rose-mode';
 function choose(project, mode) {
  const name = key(project);
  try {
   if (mode === undefined) mode = localStorage.getItem(name);
   else localStorage.setItem(name, mode);
  } catch {} // Blocked storage must not disable the switch.
  root.dataset.project = project;
  root.dataset.mode = mode === 'night' ? 'night' : 'day';
  return root.dataset.mode === 'night';
 }
 const requested = new URLSearchParams(location.search).get('project');
 choose(['stable','beta','pdf'].includes(requested) ? requested : 'all');
 return choose;
})();
