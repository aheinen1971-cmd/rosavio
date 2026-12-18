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
  const days=Array.isArray(data.downloadHistory) ? data.downloadHistory.slice(-30).reverse() : [];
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
    const rows=days.map(day=>{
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
  }
  if(!controls.children.length){
    for(const [key,label] of Object.entries({rosavio:'Rosavio · Windows + TAR',deb:'DEB',pdf:'PDF Digital'})){
      const b=document.createElement('button');
      b.type='button'; b.value=key; b.textContent=label;
      controls.append(b);
    }
  }
  controls.onclick=e=>{if(e.target.tagName==='BUTTON')show(e.target.value);};
  show(panel.dataset.series||'rosavio');
}
