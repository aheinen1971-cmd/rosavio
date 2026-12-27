// SPDX-License-Identifier: MPL-2.0
(()=>{
'use strict';
const local=location.protocol==='about:',base='https://aheinen1971-cmd.github.io/rosavio/';
const $=id=>document.getElementById(id),selector=$('ubo-language');
const node=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;n.className=cls;return n};
function link(text,url){const a=node('a',text);a.href=url;a.rel='noopener noreferrer';return a}
const channels=['windows','linux'].map(key=>({key,p:betaPlatforms.platform(key)}));
let l,t,w,pw,info,theme;
const dark=matchMedia('(prefers-color-scheme:dark)');
try{theme=localStorage.getItem('rose-mode')}catch{}
function paint(){
 const night=theme?theme==='night':dark.matches;
 document.documentElement.dataset.mode=night?'night':'day';
 $('theme').textContent=night?'☀':'☾';$('theme').setAttribute('aria-pressed',String(night))
}
$('theme').onclick=()=>{theme=document.documentElement.dataset.mode==='night'?'day':'night';try{localStorage.setItem('rose-mode',theme)}catch{}paint()};
dark.onchange=paint;paint();
const insideWords={
 "de": [
  "Einblick in die Beta",
  "Tabs und Downloads",
  "Im blauen Design erkennst du den aktiven Tab an der hellen Linie, dem Farbverlauf und der kräftigeren Schrift. Beim Darüberfahren erscheint ein feiner Rahmen. Im Downloadmenü hat jede Datei eine eigene Karte mit hervorgehobenem Namen, gleichmäßig breiten Ziffern und blauem Fortschrittsbalken. Sicherheitswarnungen bleiben sichtbar.",
  "Welche KI steckt im Assistenten?",
  "Qwen3.8-27B ist ein Sprachmodell, das auf deinem PC läuft. Füge selbst einen Text ein und wähle „Zusammenfassen“, „Erklären“ oder „Frage stellen“. Der Zähler zeigt dir, wie viel Platz bleibt. Die Antwort erscheint in einem eigenen Bereich. Die KI liest die offene Seite nicht automatisch und sendet deinen Text nicht in die Cloud. Prüfe wichtige Angaben am Original.",
  "Du brauchst PDF Digital ab 1.110.0 und das separat installierte Modell. PDF Digital darf geschlossen bleiben. Der lokale Dienst startet bei Bedarf und beendet sich nach drei Minuten ohne Nutzung.",
  "Zeichen für Text / Frage",
  "Der Assistent läuft ohne PDF Digital. Richte den eigenen lokalen KI-Dienst mit Laufzeit und Modell ein."
 ],
 "en": [
  "Inside the Beta",
  "Tabs and downloads",
  "In the blue theme, a bright line, a gradient and bolder text mark the active tab. Hover to see a fine outline. Each download card highlights the file name, with fixed-width digits and a blue progress bar. Security warnings stay visible.",
  "What powers the assistant?",
  "Qwen3.8-27B is a language model running on your PC. Paste text and choose to summarise, explain or ask a question. A counter tracks the length and the answer has its own area. The assistant never reads the page automatically or sends your text to the cloud. Check important details against the original.",
  "Requires PDF Digital 1.110.0 or later and the separately installed model. PDF Digital can stay closed. The local service starts on demand and stops after three idle minutes.",
  "Characters for text / question",
  "No PDF Digital needed. Set up the standalone local AI service with its runtime and model."
 ],
 "fr": [
  "Découvrir la bêta",
  "Onglets et téléchargements",
  "Dans le thème bleu, un trait clair, un dégradé et un texte plus épais signalent l’onglet actif. Un contour apparaît au survol. Chaque fiche met en avant le nom du fichier, avec des chiffres de largeur fixe et une barre de progression bleue. Les alertes restent visibles.",
  "Quelle IA utilise l’assistant ?",
  "Qwen3.8-27B est un modèle de langage local. Collez un texte pour le résumer, l’expliquer ou poser une question. Un compteur indique la longueur et la réponse a son propre espace. Aucune lecture automatique de la page ni envoi du texte dans le cloud. Vérifiez les détails importants dans l’original.",
  "Installez PDF Digital 1.110.0 ou ultérieur et le modèle séparément. PDF Digital peut rester fermé. Le service démarre à la demande et s’arrête après trois minutes d’inactivité.",
  "Caractères du texte / de la question",
  "PDF Digital n’est pas nécessaire. Configurez le service d’IA local autonome avec son moteur et son modèle."
 ],
 "es": [
  "Dentro de la beta",
  "Pestañas y descargas",
  "En el tema azul, una línea clara, un degradado y la letra más gruesa marcan la pestaña activa. Al pasar el ratón aparece un borde. Cada tarjeta destaca el nombre del archivo, con cifras de ancho fijo y una barra de progreso azul. Los avisos siguen visibles.",
  "¿Qué IA usa el asistente?",
  "Qwen3.8-27B es un modelo de lenguaje local. Pega texto para resumirlo, explicarlo o hacer una pregunta. Un contador indica la longitud y la respuesta tiene su propio espacio. No se lee la página automáticamente ni se envía el texto a la nube. Comprueba los datos importantes en el original.",
  "Instala PDF Digital 1.110.0 o posterior y el modelo por separado. PDF Digital puede permanecer cerrado. El servicio se inicia cuando lo necesitas y se detiene tras tres minutos de inactividad.",
  "Caracteres del texto / de la pregunta",
  "No necesitas PDF Digital. Configura el servicio de IA local independiente con su motor y modelo."
 ],
 "nl": [
  "In de bèta",
  "Tabbladen en downloads",
  "In het blauwe thema herken je het actieve tabblad aan een lichte lijn, een kleurverloop en dikkere letters. Bij aanwijzen verschijnt een rand. Elke downloadkaart toont de bestandsnaam vet, cijfers van gelijke breedte en een blauwe voortgangsbalk. Waarschuwingen blijven zichtbaar.",
  "Welke AI gebruikt de assistent?",
  "Qwen3.8-27B is een lokaal taalmodel. Plak tekst om samen te vatten, uitleg te krijgen of een vraag te stellen. Een teller toont de lengte en het antwoord staat apart. De pagina wordt niet automatisch gelezen en je tekst gaat niet naar de cloud. Controleer belangrijke gegevens in het origineel.",
  "Installeer PDF Digital 1.110.0 of hoger en het model afzonderlijk. PDF Digital mag gesloten blijven. De dienst start wanneer nodig en stopt na drie minuten inactiviteit.",
  "Tekens voor tekst / vraag",
  "PDF Digital is niet nodig. Stel de zelfstandige lokale AI-dienst in met de bijbehorende runtime en het model."
 ],
 "it": [
  "Dentro la beta",
  "Schede e download",
  "Nel tema blu, una linea chiara, una sfumatura e il grassetto indicano la scheda attiva. Al passaggio del mouse appare un bordo. Ogni riquadro evidenzia il nome del file, con cifre a larghezza fissa e una barra di avanzamento blu. Gli avvisi restano visibili.",
  "Quale IA usa l’assistente?",
  "Qwen3.8-27B è un modello linguistico locale. Incolla il testo per riassumerlo, spiegarlo o fare una domanda. Un contatore indica la lunghezza e la risposta ha uno spazio dedicato. Nessuna lettura automatica della pagina né invio del testo al cloud. Verifica i dati importanti nell’originale.",
  "Installa PDF Digital 1.110.0 o successivo e il modello separatamente. PDF Digital può restare chiuso. Il servizio si avvia su richiesta e si arresta dopo tre minuti di inattività.",
  "Caratteri del testo / della domanda",
  "PDF Digital non serve. Configura il servizio di IA locale autonomo con il motore e il modello."
 ],
 "pt-PT": [
  "Conheça a beta",
  "Separadores e transferências",
  "No tema azul, uma linha clara, um gradiente e o negrito distinguem o separador ativo. Surge um contorno ao passar o rato. Cada cartão destaca o nome do ficheiro, com algarismos de largura fixa e uma barra de progresso azul. Os avisos continuam visíveis.",
  "Que IA utiliza o assistente?",
  "Qwen3.8-27B é um modelo de linguagem local. Cole texto para resumir, explicar ou fazer uma pergunta. Um contador indica o comprimento e a resposta aparece em separado. A página não é lida automaticamente e o texto não é enviado para a nuvem. Confirme os dados importantes no original.",
  "Instale o PDF Digital 1.110.0 ou superior e o modelo em separado. O PDF Digital pode ficar fechado. O serviço inicia quando necessário e para após três minutos de inatividade.",
  "Caracteres do texto / da pergunta",
  "Não precisa do PDF Digital. Configure o serviço de IA local autónomo com o motor e o modelo."
 ],
 "pl": [
  "Poznaj wersję beta",
  "Karty i pobieranie",
  "W niebieskim motywie aktywną kartę wyróżniają jasna linia, gradient i pogrubiony tekst. Po najechaniu pojawia się obramowanie. Każdy pobierany plik ma własny panel z wyróżnioną nazwą, cyframi o stałej szerokości i niebieskim paskiem postępu. Ostrzeżenia pozostają widoczne.",
  "Z jakiej AI korzysta asystent?",
  "Qwen3.8-27B to lokalny model językowy. Wklej tekst, aby uzyskać streszczenie, wyjaśnienie lub zadać pytanie. Licznik pokazuje długość, a odpowiedź pojawia się osobno. Asystent nie czyta automatycznie strony ani nie wysyła tekstu do chmury. Sprawdź ważne dane w oryginale.",
  "Zainstaluj PDF Digital od wersji 1.110.0 i osobno model. PDF Digital może pozostać zamknięty. Usługa uruchamia się na żądanie i wyłącza po trzech minutach bezczynności.",
  "Znaki tekstu / pytania",
  "Nie potrzebujesz PDF Digital. Skonfiguruj niezależną lokalną usługę AI ze środowiskiem uruchomieniowym i modelem."
 ],
 "cs": [
  "Pohled do betaverze",
  "Panely a stahování",
  "V modrém motivu označuje aktivní panel světlá čára, přechod a tučnější písmo. Po najetí se zobrazí obrys. Každá karta stahování zvýrazňuje název souboru, má stejně široké číslice a modrý ukazatel průběhu. Varování zůstávají viditelná.",
  "Jakou AI asistent používá?",
  "Qwen3.8-27B je místní jazykový model. Vložte text a vyberte shrnutí, vysvětlení nebo otázku. Počítadlo ukazuje délku a odpověď má vlastní prostor. Stránka se nečte automaticky a text se neposílá do cloudu. Důležité údaje ověřte v originálu.",
  "Nainstalujte PDF Digital 1.110.0 nebo novější a zvlášť model. PDF Digital může zůstat zavřený. Služba se spustí podle potřeby a po třech minutách nečinnosti skončí.",
  "Znaky textu / otázky",
  "PDF Digital není potřeba. Nastavte samostatnou místní službu AI s běhovým prostředím a modelem."
 ],
 "da": [
  "Se betaversionen",
  "Faner og downloads",
  "I det blå tema viser en lys streg, en farveovergang og kraftigere skrift den aktive fane. En kant vises ved musemarkøren. Hvert kort fremhæver filnavnet med cifre i fast bredde og en blå statuslinje. Advarsler forbliver synlige.",
  "Hvilken AI bruger assistenten?",
  "Qwen3.8-27B er en lokal sprogmodel. Indsæt tekst for at få et resumé, en forklaring eller stille et spørgsmål. En tæller viser længden, og svaret vises separat. Siden læses ikke automatisk, og teksten sendes ikke til skyen. Tjek vigtige oplysninger i originalen.",
  "Installér PDF Digital 1.110.0 eller nyere og modellen separat. PDF Digital kan forblive lukket. Tjenesten starter efter behov og stopper efter tre minutters inaktivitet.",
  "Tegn i tekst / spørgsmål",
  "Du behøver ikke PDF Digital. Konfigurer den selvstændige lokale AI-tjeneste med kørselsmiljø og model."
 ],
 "sv-SE": [
  "Upptäck betan",
  "Flikar och hämtningar",
  "I det blå temat markeras den aktiva fliken med en ljus linje, en toning och kraftigare text. En ram visas när du pekar. Varje kort framhäver filnamnet, med jämnbreda siffror och en blå förloppsindikator. Varningar syns fortfarande.",
  "Vilken AI använder assistenten?",
  "Qwen3.8-27B är en lokal språkmodell. Klistra in text för att sammanfatta, förklara eller ställa en fråga. En räknare visar längden och svaret visas separat. Sidan läses inte automatiskt och texten skickas inte till molnet. Kontrollera viktiga uppgifter i originalet.",
  "Installera PDF Digital 1.110.0 eller senare och modellen separat. PDF Digital kan vara stängt. Tjänsten startar vid behov och avslutas efter tre minuters inaktivitet.",
  "Tecken i text / fråga",
  "PDF Digital behövs inte. Konfigurera den fristående lokala AI-tjänsten med körmiljö och modell."
 ],
 "nb-NO": [
  "Utforsk betaen",
  "Faner og nedlastinger",
  "I det blå temaet vises den aktive fanen med en lys strek, fargeovergang og fetere tekst. En ramme vises når du peker. Hvert kort fremhever filnavnet og har like brede sifre og en blå fremdriftslinje. Advarsler er fortsatt synlige.",
  "Hvilken KI bruker assistenten?",
  "Qwen3.8-27B er en lokal språkmodell. Lim inn tekst for å få et sammendrag, en forklaring eller stille et spørsmål. En teller viser lengden og svaret vises separat. Siden leses ikke automatisk og teksten sendes ikke til skyen. Sjekk viktige opplysninger i originalen.",
  "Installer PDF Digital 1.110.0 eller nyere og modellen separat. PDF Digital kan være lukket. Tjenesten starter ved behov og stopper etter tre minutter uten aktivitet.",
  "Tegn i tekst / spørsmål",
  "Du trenger ikke PDF Digital. Konfigurer den selvstendige lokale KI-tjenesten med kjøremiljø og modell."
 ],
 "fi": [
  "Tutustu beetaan",
  "Välilehdet ja lataukset",
  "Sinisessä teemassa aktiivisen välilehden tunnistaa vaaleasta viivasta, liukuväristä ja lihavoinnista. Osoitin tuo reunuksen näkyviin. Latauskortissa on korostettu tiedostonimi, tasalevyiset numerot ja sininen edistymispalkki. Varoitukset säilyvät näkyvissä.",
  "Mitä tekoälyä avustaja käyttää?",
  "Qwen3.8-27B on paikallinen kielimalli. Liitä teksti ja valitse tiivistelmä, selitys tai kysymys. Laskuri näyttää pituuden ja vastaus näkyy erikseen. Sivua ei lueta automaattisesti eikä tekstiä lähetetä pilveen. Tarkista tärkeät tiedot alkuperäisestä.",
  "Asenna PDF Digital 1.110.0 tai uudempi sekä malli erikseen. PDF Digital voi olla suljettuna. Palvelu käynnistyy tarvittaessa ja sulkeutuu kolmen minuutin käyttötauon jälkeen.",
  "Merkkejä tekstissä / kysymyksessä",
  "Et tarvitse PDF Digitalia. Ota käyttöön itsenäinen paikallinen tekoälypalvelu, sen suoritusympäristö ja malli."
 ],
 "tr": [
  "Betayı keşfedin",
  "Sekmeler ve indirmeler",
  "Mavi temada etkin sekme açık renkli çizgi, renk geçişi ve kalın yazıyla belirginleşir. Üzerine gelince çerçeve görünür. İndirme kartlarında dosya adı vurgulanır, rakamlar eşit genişliktedir ve ilerleme çubuğu mavidir. Uyarılar görünür kalır.",
  "Asistan hangi yapay zekâyı kullanıyor?",
  "Qwen3.8-27B yerel bir dil modelidir. Metni yapıştırıp özet, açıklama veya soru seçin. Sayaç uzunluğu gösterir, yanıt ayrı bir alanda görünür. Sayfa otomatik okunmaz, metin buluta gönderilmez. Önemli bilgileri asıl metinden doğrulayın.",
  "PDF Digital 1.110.0 veya üstünü ve modeli ayrı ayrı kurun. PDF Digital kapalı kalabilir. Hizmet gerektiğinde başlar ve üç dakika kullanılmazsa durur.",
  "Metin / soru karakter sayısı",
  "PDF Digital gerekmez. Bağımsız yerel yapay zekâ hizmetini çalışma ortamı ve modelle birlikte kurun."
 ],
 "uk": [
  "Огляд бета-версії",
  "Вкладки й завантаження",
  "У синій темі активну вкладку виділяють світла лінія, градієнт і жирніший текст. При наведенні з’являється рамка. Картка завантаження має виділену назву файлу, цифри однакової ширини й синю смугу перебігу. Попередження залишаються видимими.",
  "Який ШІ використовує помічник?",
  "Qwen3.8-27B — локальна мовна модель. Вставте текст, щоб отримати стислий виклад, пояснення чи поставити запитання. Лічильник показує довжину, відповідь з’являється окремо. Сторінка не читається автоматично, текст не надсилається в хмару. Звіряйте важливі дані з оригіналом.",
  "Установіть PDF Digital версії 1.110.0 або новішої та окремо модель. PDF Digital можна закрити. Служба запускається за потреби й вимикається після трьох хвилин бездіяльності.",
  "Символи тексту / запитання",
  "PDF Digital не потрібен. Налаштуйте окрему локальну службу ШІ із середовищем виконання та моделлю."
 ],
 "el": [
  "Γνωρίστε την Beta",
  "Καρτέλες και λήψεις",
  "Στο μπλε θέμα, μια φωτεινή γραμμή, μια διαβάθμιση και έντονα γράμματα δείχνουν την ενεργή καρτέλα. Όταν περνά ο δείκτης εμφανίζεται περίγραμμα. Κάθε κάρτα λήψης τονίζει το όνομα αρχείου, με ισοπλατή ψηφία και μπλε γραμμή προόδου. Οι προειδοποιήσεις παραμένουν ορατές.",
  "Ποια τεχνητή νοημοσύνη χρησιμοποιεί ο βοηθός;",
  "Το Qwen3.8-27B είναι τοπικό γλωσσικό μοντέλο. Επικολλήστε κείμενο για περίληψη, εξήγηση ή ερώτηση. Ο μετρητής δείχνει το μήκος και η απάντηση εμφανίζεται χωριστά. Η σελίδα δεν διαβάζεται αυτόματα και το κείμενο δεν αποστέλλεται στο νέφος. Ελέγξτε τα σημαντικά στοιχεία στο πρωτότυπο.",
  "Εγκαταστήστε το PDF Digital 1.110.0 ή νεότερο και χωριστά το μοντέλο. Το PDF Digital μπορεί να μείνει κλειστό. Η υπηρεσία ξεκινά όταν χρειάζεται και σταματά μετά από τρία λεπτά αδράνειας.",
  "Χαρακτήρες κειμένου / ερώτησης",
  "Δεν χρειάζεστε το PDF Digital. Ρυθμίστε την αυτόνομη τοπική υπηρεσία AI με το περιβάλλον εκτέλεσης και το μοντέλο."
 ],
 "ja": [
  "ベータ版の見どころ",
  "タブとダウンロード",
  "青いテーマでは明るい線、グラデーション、太字で選択中のタブを示し、ポインターを重ねると枠が表示されます。ダウンロードはファイルごとにカードで表示し、ファイル名を強調。数字は等幅で進行状況は青いバーで示します。警告は引き続き表示されます。",
  "アシスタントの AI は？",
  "Qwen3.8-27B はパソコン上で動く言語モデルです。テキストを貼り付けて要約、解説、質問を選ぶと、文字数と専用の回答欄が表示されます。ページを自動で読んだり、文章をクラウドに送ったりしません。重要な情報は原文と照合してください。",
  "PDF Digital 1.110.0 以降とモデルを個別にインストールしてください。PDF Digital を閉じたままでも必要時にサービスが起動し、3 分間使わないと停止します。",
  "本文／質問の文字数",
  "PDF Digital は不要です。独立したローカル AI サービスと実行環境、モデルを設定してください。"
 ],
 "ko": [
  "베타 살펴보기",
  "탭 및 다운로드",
  "파란 테마에서 밝은 선과 그라데이션, 굵은 글씨로 활성 탭을 표시합니다. 마우스를 올리면 테두리가 나타납니다. 다운로드 카드에는 강조된 파일 이름, 고정 폭 숫자와 파란 진행 막대가 표시됩니다. 경고는 계속 보입니다.",
  "도우미는 어떤 AI를 사용하나요?",
  "Qwen3.8-27B는 PC에서 실행되는 언어 모델입니다. 텍스트를 붙여넣고 요약, 설명 또는 질문을 선택하세요. 글자 수가 표시되고 답변은 별도 영역에 나타납니다. 페이지를 자동으로 읽거나 텍스트를 클라우드로 보내지 않습니다. 중요한 정보는 원문과 대조하세요.",
  "PDF Digital 1.110.0 이상과 모델을 따로 설치하세요. PDF Digital을 닫아도 필요할 때 서비스가 시작되며 3분간 사용하지 않으면 종료됩니다.",
  "본문 / 질문 글자 수",
  "PDF Digital이 필요하지 않습니다. 독립적인 로컬 AI 서비스와 실행 환경, 모델을 설정하세요."
 ],
 "ar": [
  "نظرة على النسخة التجريبية",
  "الألسنة والتنزيلات",
  "في السمة الزرقاء يبرز اللسان النشط بخط فاتح وتدرج لوني ونص عريض. يظهر إطار عند تمرير المؤشر. تبرز كل بطاقة تنزيل اسم الملف وتعرض أرقامًا متساوية العرض وشريط تقدم أزرق. تظل التحذيرات ظاهرة.",
  "ما نموذج الذكاء الاصطناعي الذي يستخدمه المساعد؟",
  "Qwen3.8-27B نموذج لغوي يعمل على جهازك. ألصق النص واختر التلخيص أو الشرح أو طرح سؤال. يعرض العداد طول النص وتظهر الإجابة في مساحة منفصلة. لا تُقرأ الصفحة تلقائيًا ولا يُرسل النص إلى السحابة. راجع المعلومات المهمة في الأصل.",
  "ثبّت PDF Digital بالإصدار 1.110.0 أو أحدث وثبّت النموذج بشكل منفصل. يمكن إبقاء البرنامج مغلقًا. تبدأ الخدمة عند الحاجة وتتوقف بعد ثلاث دقائق من الخمول.",
  "عدد أحرف النص / السؤال",
  "لا تحتاج إلى PDF Digital. أعدّ خدمة الذكاء الاصطناعي المحلية المستقلة مع بيئة التشغيل والنموذج."
 ],
 "he": [
  "הצצה לגרסת הבטא",
  "לשוניות והורדות",
  "בערכת הנושא הכחולה הלשונית הפעילה מסומנת בקו בהיר, במעבר צבע ובטקסט מודגש. במעבר העכבר מופיעה מסגרת. בכל כרטיס הורדה שם הקובץ מודגש ולצדו ספרות ברוחב אחיד ופס התקדמות כחול. האזהרות נשארות גלויות.",
  "באיזה מודל משתמש העוזר?",
  "Qwen3.8-27B הוא מודל שפה שפועל במחשב שלך. אפשר להדביק טקסט ולבחור סיכום, הסבר או שאלה. מונה מציג את האורך והתשובה מופיעה בנפרד. הדף אינו נקרא אוטומטית והטקסט לא נשלח לענן. כדאי לבדוק פרטים חשובים מול המקור.",
  "יש להתקין PDF Digital מגרסה 1.110.0 ומעלה ואת המודל בנפרד. התוכנה יכולה להישאר סגורה. השירות מתחיל לפי הצורך ונעצר אחרי שלוש דקות ללא פעילות.",
  "תווים בטקסט / בשאלה",
  "אין צורך ב־PDF Digital. יש להגדיר את שירות הבינה המלאכותית המקומי העצמאי עם סביבת ההרצה והמודל."
 ]
};
function showInside(){
 const el=$('inside');
 if(!el||local)return;
 const [heading,tabs,changes,ai,explanation,requirements,limits,linux]=insideWords[l];
 const [tab,assistant]=el.querySelectorAll('details');
 const [body,setup]=assistant.querySelectorAll('p');
 const pub=channels[0].pub;
 el.hidden=false;
 el.querySelector('h2').textContent=heading;
 tab.querySelector('summary').textContent=tabs+' · Windows & Linux';
 tab.querySelector('p').textContent=changes;
 assistant.querySelector('summary').textContent=ai+' · Windows & Linux';
 const title=assistant.querySelector('strong');
 title.replaceChildren();
 if(pub?.model)title.append(link(pub.model+' · '+pub.build+' ↗',pub.release));
 else title.textContent=channels[0].busy?'…':t[4];
 body.textContent=(pub?.model?'':new Intl.DateTimeFormat(l).format(new Date(2026,11,25))+' · ')+explanation.replace('Qwen3.8-27B','⁦'+(pub?.model||'Qwen3.8-27B')+'⁩');
 setup.replaceChildren(node('b','Linux · '),linux,node('br'),node('br'),node('b','Windows · '),requirements);
 assistant.querySelector('small').textContent=limits+' · ⁦4 000 / 400⁩';
}
function choose(value){
 l=Object.keys(hubWords).find(x=>x.split('-')[0]===value?.toLowerCase().split('-')[0])||'de';
 selector.value=l;document.documentElement.lang=l;document.documentElement.dir=['ar','he'].includes(l)?'rtl':'ltr';
 t=hubWords[l];w=centerWords[l].split('|');pw=packageWords[l].split('|');
 const [question,help,rows,features,exclusive]=hubCompare[l];
 const tools=$('features');
 tools.replaceChildren();
 for(const group of [exclusive,features]){
  if(!group || group.length<2)continue;
  const line=node('p');
  line.append(node('b',group[0]),node('br'),group.slice(1).join(' · '));
  tools.append(line);
 }
 document.title='Rosavio Beta · '+t[0];
 for(const [id,title] of Object.entries({heading:local?t[0]:'Rosavio Beta',intro:t[6],refresh:t[13],faq:t[5],video:t[9],compare:question,tools:help,stats:t[10],build:t[0],navBuild:local?'Rosavio Beta ↗':t[5],navDown:(local?w[9]:w[12])+' ↓',report:t[12]+' ↗',summary:w[0]+' ↗',events:w[3]}))$(id).textContent=title;
 $('navBuild').href=local?base+'beta/?lang='+l:'#faq';
 $('summary').href=base+'status/?lang='+l+'&project=beta';
 $('stable').href=base+(l==='de'?'':l+'.html');
 $('theme').title=w[1];$('theme').setAttribute('aria-label',w[1]);
 $('compareRows').replaceChildren(...rows.map(([name,a,b])=>{
  const section=node('article');section.append(node('h3',name));
  const sides=a===b?[['Rosavio Stable & Rosavio Beta',a]]:[['Rosavio Stable',a],['Rosavio Beta',b]];
  for(const [label,body] of sides){
   const line=node('p');line.append(node('bdi',label), ' · ',body);section.append(line)
  }
  return section;
 }));
 $('extra').hidden=local||l!=='de';
 render()
}
// Read only the release commit already verified by the package and feed checks.
const changeCache=new Map();
async function loadChanges(c,pub){
 if(!pub||typeof betaChanges==='undefined'||betaChanges[c.key]?.[pub.sha]||
    !/^[a-f0-9]{40}$/.test(pub.sha)||changeCache.has(pub.sha))return;
 try{
  const url='https://raw.githubusercontent.com/aheinen1971-cmd/rosavio/'+pub.sha+'/beta/control/changes.json';
  const response=await fetch(url,{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000)});
  if(!response.ok)return;
  const raw=await response.text();
  if(raw.length>90000)return;
  const data=JSON.parse(raw),translations={};
  if(Object.keys(data).length!==20)return;
  for(const key of Object.keys(betaChanges.texts)){
   const row=data[({en:'en-US',es:'es-ES'})[key]||key];
   if(!Array.isArray(row)||row.length!==2||!row.every(t=>typeof t==='string'&&t.trim()&&t.length<=1800))return;
   translations[key]=row[1];
  }
  changeCache.set(pub.sha,translations);
  if(c.pub===pub)render();
 }catch{/* A missing translation file must never affect downloads. */}
}
function showChanges(date){
 const section=$('beta-news');
 if(!section || typeof betaChanges==='undefined')return;
 const words=betaChanges.texts[l];
 if(!words){section.hidden=true;return}
 section.querySelector('h2').textContent=words[0];
 const cards=[];
 for(const {pub,key,p} of channels){
  if(!pub)continue;
  const card=node('article');
  const label=node('bdi',p.label+' · '+pub.version);
  const title=node('h3');title.append(label);card.append(title);
  card.append(node('small',date(pub.timestamp)+' · '+pub.build));
  const index=betaChanges[key]?.[pub.sha];
  const copy=Number.isInteger(index)&&index>0?words[index]:changeCache.get(pub.sha)?.[l];
  if(copy)card.append(node('p',copy));
  card.append(link('GitHub · '+p.label+' ↗',pub.release));
  cards.push(card);
 }
 section.querySelector('.grid').replaceChildren(...cards);
 section.hidden=!cards.length;
}
function render(){
 showInside();
 const date=n=>new Intl.DateTimeFormat(l,{dateStyle:'medium',timeStyle:'short'}).format(n);
 showChanges(date);
 const own=channels.find(c=>c.key===info?.platform),pub=own?.pub;
 $('local').hidden=!local;
 if(local){
  const valid=info?.build&&pub;
  const state=!valid?t[4]:info.build===pub.build&&pub.version===info.version?t[3]:pub.build>info.build?t[2]:t[4];
  $('local').replaceChildren(node('strong',t[1]+' · '+(info?info.version+' · '+info.build:'—')),node('span',state));
  $('shield').textContent='uBlock Origin · '+(info?.active?'✓ '+info.ubo:t[4]);
  $('filters').hidden=!info?.active;$('filters').textContent=t[11]+' ↗';
 }
 $('history').replaceChildren();$('chart').replaceChildren();
 for(const c of channels){
  const {p,run,steps,pub,key}=c,box=$(key),open=box.querySelector('details')?.open;
  box.dataset.shield=pub?.features?.startsWith('uBlock Origin ·')?'verified':'';
  box.replaceChildren(node('h3',p.label+' · x64'));
  if(!local)box.append(link(t[0]+' ↗','status/?platform='+key+'&lang='+l));
  if(run&&steps){
   const count=steps.filter(s=>s?.conclusion==='success').length;
   const complete=run.conclusion==='success'&&run.head_sha===pub?.sha&&count===7;
   const pct=count===7&&!complete?'—':Math.floor(count*100/7)+'%';
   const titles=[w[9],pw[4],pw[0],w[7],key==='windows'?pw[6]:w[7],pw[5],w[6]];
   const index=steps.findIndex(s=>s?.status==='in_progress'||s?.conclusion==='failure');
   const d=node('details'),ol=node('ol');d.open=!!open;
   d.append(node('summary',pw[0]+' · '+count+'/7'+(index>=0?' · '+titles[index]:'')),ol);
   steps.forEach((s,i)=>ol.append(node('li',(phaseIcons[s?.conclusion||s?.status]||'—')+' '+titles[i])));
   const running=run.status==='in_progress';
   const state=complete?'✓ '+w[6]:running?'◉ '+w[13]:run.status==='completed'?'⚠ '+t[4]:'◷ '+w[9];
   box.append(node('b',pct,'pct'),node('p',state,'state'));
   const mins=Math.floor((run.checkedAt-Date.parse(run.run_started_at))/60000);
   if(running&&mins>=0)box.append(node('small',w[5]+' · '+new Intl.NumberFormat(l,{style:'unit',unit:'minute'}).format(mins)));
   box.append(d,link(w[9]+' · '+date(run.checkedAt)+' ↗','https://github.com/aheinen1971-cmd/rosavio/actions/runs/'+run.id));
   const next=betaPlatforms.notes(run.head_sha);
   if(run.status!=='completed'&&next.split(' · ').length===6)$('history').append(node('p',p.label+' · '+w[13]+' · '+next));
  }
  if(!pub){
   box.append(node('p',w[6]+' · '+(c.busy?'…':t[4])));
   if(!c.busy){
    if(betaPlatforms.retryAt())box.append(node('small','GitHub · API · '+w[9]+' → '+date(betaPlatforms.retryAt())));
    box.append(link('GitHub · '+p.label+' ↗','https://github.com/aheinen1971-cmd/rosavio/actions?query=branch%3A'+encodeURIComponent(p.branch)));
   }
   continue
  }
  box.append(node('h4',w[6]+' · '+pub.version),node('small',date(pub.timestamp)+' · '+pub.build));
  const down=link(w[12]+' ↓',pub.archive.browser_download_url);down.className='cta';
  if(!local)box.append(down,node('p',key==='windows'?t[7]:t[8]+' ./rosaviobeta/rosaviobeta'));
  const check=node('details');check.append(node('summary','SHA-256'),node('code',pub.archive.digest.slice(7)));box.append(check);
  const entry=node('p');entry.append(link(p.label+' · '+pub.version+' · '+date(pub.timestamp)+' ↗',pub.release));
  if(pub.features.split(' · ').length===6)entry.append(node('small',pub.features));
  $('history').append(entry);
  if(Number.isSafeInteger(pub.archive.download_count)){
   const n=pub.archive.download_count,bar=node('progress');bar.max=Math.max(1,...channels.map(x=>x.pub?.archive.download_count||0));bar.value=n;
   const row=node('details'),caption=node('summary',p.label+' · '+new Intl.NumberFormat(l).format(n));
   row.append(caption,node('small',pub.archive.name+' · '+pub.version+' · '+date(pub.timestamp)));
   bar.setAttribute('aria-label',caption.textContent);$('chart').append(row,bar)
  }
 }
 for(const id of ['chart','history'])if(!$(id).children.length)$(id).textContent=channels.some(c=>c.busy)?'…':t[4];
 $('refresh').disabled=channels.some(c=>c.busy);
 document.dispatchEvent(new Event('rosavio-beta-checked'));
}
async function refresh(c){
 if(c.busy||document.hidden)return;
 c.busy=true;c.run=c.steps=c.pub=null;render();
 try{
  const list=await c.p.runs(),run=list[0],jobs=await c.p.jobsFor(run);
  c.run=run;c.steps=c.p.phases.map((name,i)=>jobs.jobs.find(j=>j.name===c.p.job(i))?.steps?.find(s=>s.name===name));
  c.pub=await c.p.verified(list,jobs);
  void loadChanges(c,c.pub);
 }catch{}finally{c.busy=false;c.at=Date.now();render()}
}
window.addEventListener('pageshow',e=>{if(e.persisted){channels.forEach(refresh);if(local)document.dispatchEvent(new Event('BetaStatusRead'))}});
function due(){for(const c of channels)if(!c.at||Date.now()-c.at>=600000)refresh(c)}
selector.addEventListener('change',()=>{choose(selector.value);if(!local){const u=new URL(location.href);u.searchParams.set('lang',l);history.replaceState(null,'',u)}});
$('refresh').onclick=()=>{channels.forEach(refresh);if(local)document.dispatchEvent(new Event('BetaStatusRead'))};
choose(new URLSearchParams(location.search).get('lang')||navigator.language);
if(local){
 document.addEventListener('BetaStatusReady',()=>{info=JSON.parse($('local').dataset.info);if(!document.body.dataset.ready)choose(info.locale);document.body.dataset.ready='true';render()});
 document.dispatchEvent(new Event('BetaStatusRead'));
}
document.addEventListener('visibilitychange',()=>{
 if(local&&!document.hidden)document.dispatchEvent(new Event('BetaStatusRead'));
 due()
});setInterval(due,60000);due();
})();
