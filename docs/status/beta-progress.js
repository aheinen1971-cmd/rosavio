'use strict';
// Package milestones only. Raw job step counts include setup, caches and cleanup.
const betaProgress=(()=>{
 const labels={
 de:'Bauphase|Vorprüfung|Browser bauen|Paket testen|Update signieren|Signatur prüfen|Vorgängerpaket laden|Update testen|Veröffentlichen',
 en:'Build phase|Preflight checks|Build browser|Test package|Sign update|Verify signature|Fetch previous package|Test update|Publish',
 fr:'Phase de compilation|Vérifications initiales|Compiler le navigateur|Tester le paquet|Signer la mise à jour|Vérifier la signature|Récupérer le paquet précédent|Tester la mise à jour|Publier',
 es:'Fase de compilación|Comprobación inicial|Compilar el navegador|Probar el paquete|Firmar la actualización|Verificar la firma|Obtener el paquete anterior|Probar la actualización|Publicar',
 nl:'Bouwfase|Voorcontrole|Browser bouwen|Pakket testen|Update ondertekenen|Handtekening controleren|Vorig pakket ophalen|Update testen|Publiceren',
 it:'Fase di compilazione|Controlli iniziali|Compilare il browser|Testare il pacchetto|Firmare l’aggiornamento|Verificare la firma|Scaricare il pacchetto precedente|Testare l’aggiornamento|Pubblicare',
 'pt-PT':'Fase de compilação|Verificação inicial|Compilar o navegador|Testar o pacote|Assinar a atualização|Verificar a assinatura|Obter o pacote anterior|Testar a atualização|Publicar',
 pl:'Etap kompilacji|Kontrola wstępna|Kompilacja przeglądarki|Test pakietu|Podpisywanie aktualizacji|Weryfikacja podpisu|Pobieranie poprzedniego pakietu|Test aktualizacji|Publikacja',
 cs:'Fáze sestavení|Úvodní kontrola|Sestavení prohlížeče|Test balíčku|Podepsání aktualizace|Ověření podpisu|Stažení předchozího balíčku|Test aktualizace|Zveřejnění',
 da:'Byggefase|Indledende kontrol|Byg browseren|Test pakken|Signér opdateringen|Kontrollér signaturen|Hent den forrige pakke|Test opdateringen|Udgiv',
 'sv-SE':'Byggfas|Förkontroll|Bygg webbläsaren|Testa paketet|Signera uppdateringen|Verifiera signaturen|Hämta föregående paket|Testa uppdateringen|Publicera',
 'nb-NO':'Byggefase|Forhåndskontroll|Bygg nettleseren|Test pakken|Signer oppdateringen|Kontroller signaturen|Hent forrige pakke|Test oppdateringen|Publiser',
 fi:'Koontivaihe|Alkutarkistus|Selaimen koonti|Paketin testaus|Päivityksen allekirjoitus|Allekirjoituksen tarkistus|Edellisen paketin haku|Päivityksen testaus|Julkaisu',
 tr:'Derleme aşaması|Ön kontrol|Tarayıcıyı derleme|Paketi test etme|Güncellemeyi imzalama|İmzayı doğrulama|Önceki paketi alma|Güncellemeyi test etme|Yayımlama',
 uk:'Етап збирання|Попередня перевірка|Збирання браузера|Тестування пакунка|Підписання оновлення|Перевірка підпису|Завантаження попереднього пакунка|Тестування оновлення|Публікація',
 el:'Στάδιο κατασκευής|Αρχικός έλεγχος|Μεταγλώττιση προγράμματος περιήγησης|Δοκιμή πακέτου|Υπογραφή ενημέρωσης|Επαλήθευση υπογραφής|Λήψη προηγούμενου πακέτου|Δοκιμή ενημέρωσης|Δημοσίευση',
 ja:'ビルド工程|事前確認|ブラウザーのビルド|パッケージのテスト|更新に署名|署名の検証|旧パッケージの取得|更新のテスト|公開',
 ko:'빌드 단계|사전 점검|브라우저 빌드|패키지 테스트|업데이트 서명|서명 확인|이전 패키지 가져오기|업데이트 테스트|배포',
 ar:'مرحلة البناء|الفحص الأولي|بناء المتصفح|اختبار الحزمة|توقيع التحديث|التحقق من التوقيع|جلب الحزمة السابقة|اختبار التحديث|النشر',
 he:'שלב הבנייה|בדיקה מקדימה|בניית הדפדפן|בדיקת החבילה|חתימה על העדכון|אימות החתימה|הורדת החבילה הקודמת|בדיקת העדכון|פרסום'
 };
 const cache=new Map();
 function describe(lang,key,states){
  const [title,pre,build,test,sign,verify,previous,update,publish]=(labels[lang]||labels.en).split('|');
  const names=[pre,build,test,sign,key==='windows'?previous:verify,update,publish];
  if(states.length!==names.length)throw Error('Invalid Beta milestones');
  const done=states.filter(s=>s==='success').length;
  const current=states.findIndex(s=>['running','failed','in_progress','failure','timed_out'].includes(s));
  const phase=current<0?'':title+' '+(current+1)+'/7 · '+names[current];
  return {done,names,phase,percent:Math.floor(done*100/7)};
 }
 function set(key,run,info){
  if(run&&info)cache.set(key,{id:run.id,attempt:run.run_attempt,status:run.status,info});
  else cache.delete(key);
  document.dispatchEvent(new Event('beta-progress'));
 }
 function get(run){
  return [...cache.values()].find(c=>c.id===run.id&&c.attempt===run.attempt&&c.status===run.state)?.info;
 }
 return {describe,set,get};
})();
