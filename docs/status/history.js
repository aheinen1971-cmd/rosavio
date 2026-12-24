'use strict';
const historyLabels = {
 de:'Downloadverlauf|Zählerstände inklusive Tests, keine Tageswerte. Entfernte Pakete können die Summe senken.',
 en:'Download history|Counts include tests and are not daily figures. Removing packages can lower the total.',
 fr:'Historique des téléchargements|Totaux incluant les tests, pas des chiffres journaliers. Retirer des paquets peut réduire le total.',
 es:'Historial de descargas|Totales con pruebas, no cifras diarias. Eliminar paquetes puede reducir el total.',
 nl:'Downloadgeschiedenis|Tellerstanden inclusief tests, geen dagcijfers. Verwijderde pakketten kunnen het totaal verlagen.',
 it:'Cronologia dei download|Totali inclusi i test, non dati giornalieri. Rimuovere pacchetti può ridurre il totale.',
 'pt-PT':'Histórico de transferências|Totais com testes, não valores diários. Remover pacotes pode reduzir o total.',
 pl:'Historia pobrań|Stany liczników z testami, nie dane dzienne. Usunięcie pakietów może obniżyć sumę.',
 cs:'Historie stahování|Stavy počítadel včetně testů, nikoli denní počty. Odebrání balíčků může součet snížit.',
 da:'Downloadhistorik|Tællerstande inklusive test, ikke dagstal. Fjernede pakker kan sænke det samlede tal.',
 'sv-SE':'Nedladdningshistorik|Mätarställningar inklusive tester, inte dagssiffror. Borttagna paket kan minska summan.',
 'nb-NO':'Nedlastingshistorikk|Tellere inkludert tester, ikke dagstall. Fjerning av pakker kan redusere summen.',
 fi:'Lataushistoria|Kokonaismäärät sisältävät testit eivätkä ole päiväkohtaisia. Pakettien poisto voi pienentää summaa.',
 tr:'İndirme geçmişi|Testler dahil toplamlar günlük sayı değildir. Paketlerin kaldırılması toplamı düşürebilir.',
 uk:'Історія завантажень|Показники лічильників із тестами, не за окремий день. Видалення пакетів може зменшити суму.',
 el:'Ιστορικό λήψεων|Σύνολα με δοκιμές, όχι ημερήσιες τιμές. Η αφαίρεση πακέτων μπορεί να μειώσει το σύνολο.',
 ja:'ダウンロード履歴|テストを含む累計で、日ごとの件数ではありません。パッケージの削除で合計が減る場合があります。',
 ko:'다운로드 기록|테스트를 포함한 누적 수치이며 일일 수치가 아닙니다. 패키지를 삭제하면 합계가 줄어들 수 있습니다.',
 ar:'سجل التنزيلات|الأعداد تشمل الاختبارات وليست أرقامًا يومية. قد ينخفض المجموع عند إزالة الحزم.',
 he:'היסטוריית הורדות|הסכומים כוללים בדיקות ואינם נתונים יומיים. הסרת חבילות עשויה להקטין את הסכום.'
};
function renderDownloadHistory(data) {
  const panel=document.getElementById('history');
  const days=Array.isArray(data.downloadHistory) ? data.downloadHistory.slice(-31).reverse() : [];
  panel.hidden=!days.length;
  if(panel.hidden)return;
  const [title,note]=historyLabels[statusLanguage].split('|');
  panel.querySelector('summary').textContent=title;
  panel.querySelector('p').textContent=note;
  const controls=panel.querySelector('div'), list=panel.querySelector('ol');
  const date=new Intl.DateTimeFormat(statusLanguage,{dateStyle:'short',timeZone:'UTC'});
  const number=new Intl.NumberFormat(statusLanguage);
  function show(key) {
    panel.dataset.series=key;
    for(const b of controls.children)b.setAttribute('aria-pressed',String(b.value===key));
    const max=Math.max(1,...days.map(d=>d[key]||0));
    const until=Date.parse(days[0].date);
    const period=Number(panel.dataset.period||7);
    const visible=days.filter(day=>until-Date.parse(day.date)<=period*86400000);
    const rows=visible.map(day=>{
      const li=document.createElement('li'),bar=document.createElement('progress');
      const value=day[key];
      li.append(date.format(new Date(day.date+'T00:00:00Z')));
      bar.setAttribute('aria-hidden','true');
      bar.max=max;
      bar.value=value||0;
      if(!Number.isSafeInteger(value))bar.style.visibility='hidden';
      li.append(bar,Number.isSafeInteger(value)?number.format(value):'—');
      return li;
    });
    list.replaceChildren(...rows);
    const ns='http://www.w3.org/2000/svg';
    let chart=panel.querySelector('figure');
    if(!chart){chart=document.createElement('figure');list.before(chart)}
    const caption=document.createElement('figcaption');
    const plot=document.createElementNS(ns,'svg');
    plot.setAttribute('viewBox','0 0 720 144');
    plot.setAttribute('aria-hidden','true');
    const series=visible.slice().reverse().filter(d=>Number.isSafeInteger(d[key])&&d[key]>=0);
    chart.hidden=!series.length;
    if(!series.length)return;
    const first=series[0],end=series.at(-1),start=Date.parse(first.date);
    const values=series.map(d=>d[key]),low=Math.min(...values),range=Math.max(1,Math.max(...values)-low);
    const label=d=>date.format(new Date(d.date+'T00:00:00Z'))+' · '+number.format(d[key]);
    const reset=()=>{caption.textContent=first===end?label(end):label(first)+' → '+label(end)};
    reset();
    function shape(tag,attrs){
      const o=document.createElementNS(ns,tag);
      for(const [k,v] of Object.entries(attrs))o.setAttribute(k,v);
      plot.append(o);return o;
    }
    for(const y of [16,72,128])shape('line',{x1:10,x2:710,y1:y,y2:y,stroke:'currentColor',opacity:0.14});
    let prev;
    for(const d of series){
      const x=first===end?360:12+696*(Date.parse(d.date)-start)/(Date.parse(end.date)-start);
      const y=128-112*(d[key]-low)/range;
      if(prev&&Date.parse(d.date)-prev.time===86400000)
        shape('line',{x1:prev.x,x2:x,y1:prev.y,y2:y,stroke:'currentColor','stroke-width':3});
      const dot=shape('circle',{cx:x,cy:y,r:6,fill:'currentColor'});
      dot.onpointerenter=dot.onclick=()=>{caption.textContent=label(d)};
      prev={time:Date.parse(d.date),x,y};
    }
    plot.onpointerleave=reset;
    chart.replaceChildren(caption,plot);
  }
  if(!controls.children.length){
    for(const [key,label] of Object.entries({rosavio:'Rosavio · Windows + TAR',deb:'DEB',pdf:'PDF Digital'})){
      const b=document.createElement('button');
      b.type='button'; b.value=key; b.textContent=label;
      controls.append(b);
    }
  }
  controls.onclick=e=>{if(e.target.tagName==='BUTTON')show(e.target.value);};
  let periods=panel.querySelector('nav');
  if(!periods){
    periods=document.createElement('nav');
    for(const n of [1,7,30]){
      const btn=document.createElement('button');btn.type='button';btn.value=n;
      btn.textContent=new Intl.NumberFormat(statusLanguage,{style:'unit',unit:'day',unitDisplay:'long'}).format(n);
      periods.append(btn);
    }
    controls.after(periods);
  }
  function select(period){
    panel.dataset.period=period;
    for(const b of periods.children)b.setAttribute('aria-pressed',String(b.value===period));
    show(panel.dataset.series||'rosavio');
  }
  periods.onclick=e=>{if(e.target.tagName==='BUTTON')select(e.target.value)};
  select(panel.dataset.period||'7');
}
