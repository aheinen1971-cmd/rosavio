// SPDX-License-Identifier: MPL-2.0
const check=require('./check-startup.cjs');
const finish=require('./finish-locale.cjs');
module.exports=async function checkedSession(locale,profile,launch,verify=check,close=finish){
 for(let attempt=0;attempt<2;attempt++){
   const dir=attempt ? profile+"-startup-retry" : profile;
   const s=await launch(dir,attempt);
   try{
     await verify(s,locale);
     return {s,profile:dir};
   }catch(error){
     await close(s,dir);
     if(attempt || error.code!=="NEW_TAB_LOADING_BLANK") throw error;
     console.warn(locale,"New tab still loading about:blank after 45s. Repeating startup once in a new profile.");
   }
 }
};
