const fs=require('fs'),path=require('path'),start=require('./native-session.cjs');
const dir=path.join(__dirname,'rosavio-pages');
const locales=Object.keys(require('./rosavio-pages/rosavio-workspace-locales.json'));
const css=fs.readFileSync(path.join(dir,'rosavio-preferences.css'),'utf8'),js=fs.readFileSync(path.join(dir,'rosavio-preferences.js'),'utf8');
const root=fs.mkdtempSync(path.resolve(process.env.TEMP||'/tmp','rv-prefs-'));
async function test(lang,i){
const s=await start(process.argv[2],path.join(root,lang),33700+i,{testLanguage:lang});
try{
await require('./select-test-content.cjs')(s);
await s.command('WebDriver:Navigate',{url:'about:preferences#home'});
const result=await s.script(`
const wait=ms=>new Promise(r=>setTimeout(r,ms));
await document.l10n.ready;await wait(450);
const doc=document.documentElement;
if(doc.lang!=="${lang}")throw Error('wrong language '+doc.lang);
if((getComputedStyle(doc).direction==='rtl')!==['ar','he'].includes(doc.lang))throw Error('direction');
const sheet=new CSSStyleSheet();sheet.replaceSync(${JSON.stringify(css)});document.adoptedStyleSheets=[...document.adoptedStyleSheets,sheet];
${js}
const visible=e=>e.getClientRects().length;
const all=q=>[...document.querySelectorAll(q)].filter(visible);
const first=all('.rv-fold')[0];
if(!first)throw Error('missing toggle');
const input=document.querySelector('#searchInput');
first.click();
input.value=first.title;
input.dispatchEvent(new Event('input',{bubbles:true,composed:true}));
await wait(550);
if(first.getAttribute('aria-expanded')!=='true'||!location.hash.includes('searchResults'))throw Error('search '+location.hash);
input.value='';
input.dispatchEvent(new Event('input',{bubbles:true,composed:true}));
await wait(300);
document.querySelector('#category-home').shadowRoot.querySelector('button').click();
await wait(200);
const pages=all('moz-page-nav-button[id^="category-"]').sort((a,b)=>Number(b.id==='category-home')-Number(a.id==='category-home'));
const out=[];
for(const nav of pages){
 if(nav.id!=='category-home')nav.shadowRoot.querySelector('button').click();
 await wait(175);
 const pane=all('setting-pane')[0];
 if(!pane||!nav.shadowRoot.querySelector('button[selected]')||out.some(row=>row[0]===location.hash))throw Error(nav.id+' '+location.hash);
 const buttons=all('.rv-fold');
 if(nav.id==='category-home' && buttons.length<3)throw Error('missing home buttons '+buttons.length);
 let count=0;
 for(const b of buttons){
 const controls=Array.from(b.parentElement.querySelectorAll('setting-control')).filter(visible);
 if(!controls.length)continue;
 if(!b.getAttribute('aria-label'))throw Error('missing label');
 const values=()=>JSON.stringify(controls.map(c=>[c.id,c.setting?.value]));
 const before=values();
 b.click();if(controls.some(visible)||b.textContent!=='+')throw Error('collapse '+nav.id);
 b.click();if(values()!==before||!controls.every(visible)||b.textContent!=='−')throw Error('expand '+nav.id);
 count++;
 }
 const colors=[];
 for(const theme of ['light','dark']){
 doc.style.colorScheme=theme;
 colors.push(getComputedStyle(document.body).backgroundColor);
 if(doc.scrollWidth>doc.clientWidth+1)throw Error('overflow '+nav.id);
 }
 if(colors[0]===colors[1])throw Error('theme '+colors);
 out.push([location.hash,count]);
}
return out;`);
if(result.error||result.length<15)throw Error(JSON.stringify(result));
console.log(lang,JSON.stringify(result));
}finally{await s.close()}
}
(async()=>{let index=0;const list=process.argv.slice(3).length?process.argv.slice(3):locales;
if(!process.argv[2]||list.some(lang=>!locales.includes(lang)))throw Error('Provide browser path and supported locales');
await Promise.all([0,1,2].map(async()=>{while(index<list.length){const i=index++;try{await test(list[i],i)}catch(e){console.error(list[i],e.message);process.exitCode=1}}}))})();
