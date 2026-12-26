const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const src=fs.readFileSync(require.resolve('../beta/control/package-locales.cjs'),'utf8');
const body=src.slice(src.indexOf('  let profile='),src.indexOf('   await require("../check-startup'));
for(const scenario of ['normal','retry','timeout','bad-port','windows']){
 test('isolated Beta launch '+scenario,async()=>{
  const calls=[];
  const start=async (bin,profile,port,opts)=>{
   calls.push({profile,port,opts});
   if(scenario==='bad-port')throw Error('invalid port');
   if(scenario==='timeout'||scenario==='windows'||scenario==='retry'&&calls.length===1)
     throw Object.assign(Error('late'),{code:'LOCALE_START_TIMEOUT'});
   return true;
  };
  const result=vm.runInNewContext('(async()=>{'+body+'return s;}finally{}})()',{
   start,root:'/tmp',locale:'fr',index:2,binary:'test',assert,fs:{existsSync:()=>false},path:require('node:path').posix,
   process:{platform:scenario==='windows'?'win32':'linux'},console:{log(){},warn(){}}
  });
  if(['normal','retry'].includes(scenario))assert.equal(await result,true);
  else await assert.rejects(result,scenario==='bad-port'?/invalid port/:/late/);
  assert.equal(calls.length,['retry','timeout'].includes(scenario)?2:1);
  assert.equal(calls[0].port,scenario==='windows'?37822:0);
  assert.equal(calls[0].opts.testLanguage,'fr');
  if(calls.length===2)assert.equal(calls[1].profile,'/tmp/fr-retry');
 });
}
