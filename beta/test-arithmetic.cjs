// SPDX-License-Identifier: MPL-2.0
const assert=require("node:assert/strict"), fs=require("node:fs"), vm=require("node:vm");
const js=fs.readFileSync(__dirname+"/control/assistant.js","utf8");
const ctx=vm.createContext({});
vm.runInContext(js.slice(js.indexOf("function localArithmetic"),js.indexOf("  async function",js.indexOf("function verifyAnswer"))),ctx);
const examples=[
  [
    "de",
    "Von 15 Rosen sind 6 rot und der Rest ist blau.",
    "Wie viele blaue Rosen sind es?"
  ],
  [
    "en-US",
    "Of 15 flowers, 6 are red and the rest are blue.",
    "How many flowers are blue?"
  ],
  [
    "fr",
    "Sur 15 fleurs, 6 sont rouges et les autres sont bleues.",
    "Combien de fleurs sont bleues ?"
  ],
  [
    "es-ES",
    "De 15 flores, 6 son rojas y el resto son azules.",
    "¿Cuántas flores son azules?"
  ],
  [
    "nl",
    "Van 15 bloemen zijn er 6 rood en de rest is blauw.",
    "Hoeveel bloemen zijn blauw?"
  ],
  [
    "it",
    "Su 15 rose, 6 sono rosse e le altre sono blu.",
    "Quante rose sono blu?"
  ],
  [
    "pt-PT",
    "De 15 flores, 6 são vermelhas e as restantes são azuis.",
    "Quantas flores são azuis?"
  ],
  [
    "pl",
    "Z 15 róż 6 jest czerwonych, a pozostałe są niebieskie.",
    "Ile zostało?"
  ],
  [
    "cs",
    "Z 15 růží je 6 červených a zbytek je modrých.",
    "Kolik růží je modrých?"
  ],
  [
    "da",
    "Af 15 roser er 6 røde og resten er blå.",
    "Hvor mange roser er blå?"
  ],
  [
    "sv-SE",
    "Av 15 rosor är 6 röda och resten är blå.",
    "Hur många rosor är blå?"
  ],
  [
    "nb-NO",
    "Av 15 roser er 6 røde og resten er blå.",
    "Hvor mange roser er blå?"
  ],
  [
    "fi",
    "15 ruusua, joista 6 on punaisia ja loput ovat sinisiä.",
    "Kuinka monta on jäljellä?"
  ],
  [
    "tr",
    "15 gül içinden 6 tanesi kırmızı ve geri kalanı mavi.",
    "Kaç tanesi mavi?"
  ],
  [
    "uk",
    "З 15 троянд 6 червоні, а решта сині.",
    "Скільки троянд сині?"
  ],
  [
    "el",
    "Από 15 μήλα, 6 είναι κόκκινα και τα υπόλοιπα πράσινα.",
    "Πόσα μήλα είναι πράσινα;"
  ],
  [
    "ja",
    "15個の箱のうち6個は赤で残りは青です。",
    "青の箱は何個ですか？"
  ],
  [
    "ko",
    "사과 15개 중 6개는 빨강이고 나머지는 파랑입니다.",
    "파랑 사과는 몇 개인가요?"
  ],
  [
    "ar",
    "من بين ١٥ وردة، ٦ حمراء والباقي زرقاء.",
    "كم بقي؟"
  ],
  [
    "he",
    "מתוך 15 פרחים, 6 אדומים והשאר כחולים.",
    "כמה פרחים כחולים?"
  ]
];
assert.deepEqual(examples.map(x=>x[0]),require("../scripts/requested-languages.json").locales);
for(const [lang,text,q] of examples){
 const ask=(t,q)=>ctx.localArithmetic(lang,"ask",t,q);
 const fmt=n=>new Intl.NumberFormat(lang,{useGrouping:false}).format(n);
 assert.equal(ask(text,q),fmt(9),lang);
 const changed=text.replace(/15|١٥/u,"203").replace(/6|٦/u,"14");
 assert.equal(ask(changed,q),fmt(189),lang);
 for(const [a,b,n] of [["14+28","14+28",42],["54 ÷ 9","54 ÷ 9",6],["3 12","3-12",-9],["123456789012×123456789012","123456789012×123456789012",123456789012n**2n]]){
   assert.equal(ask(a,b),fmt(n));
 }
 for(const v of ["5/0","4/3","2.4+5","01+3","2**5","3+4+5","5*2 EUR","2027-01-02","[ID 13]","5/2;alert()"]){
   assert.equal(ask(v,v),null);
 }
 for(const [t,p] of [[text+" 20",q],[text,"15-6"],[text,q+" 9"],[text.replace(/15|١٥/u,"2"),q],["15 6","6 + 15"],["[ID 15] 6","15-6"]])assert.equal(ask(t,p),null);
 for(const task of ["summary","explain","ask"]){
   if(task!=="ask")assert.equal(ctx.localArithmetic(lang,task,text,q),null);
   for(const v of ["9","99","-6","6 USD","[ID 15]","9.01","19%","٩٩"])assert.equal(ctx.verifyAnswer(text,task,v),false,lang+v);
   assert(ctx.verifyAnswer(text,task,text));
 }
}
assert.equal(ctx.localArithmetic("de","ask",examples[0][1],"Wie viele rote Rosen sind es?"),null);
assert.equal(ctx.localArithmetic("de","ask",examples[0][1],"Wie viele blaue Autos sind es?"),null);
console.log("PASS arithmetic and number guard in 20 locales");
