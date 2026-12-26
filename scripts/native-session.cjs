const fs = require('fs'), net = require('net'), path = require('path');
const {spawn,execFileSync} = require('child_process');
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
module.exports = async function start(binary, profile, port=2844, options={}) {
  if(options.testLanguage && !/^[a-z]{2}(-[A-Z]{2})?$/.test(options.testLanguage))throw Error('Invalid test locale');
  const dynamic=port===0 && process.platform==='linux' && !!options.testLanguage;
  const activePort=path.join(profile,'MarionetteActivePort');
  if(dynamic && fs.existsSync(profile))throw Error('Fresh automation profile required');
  fs.mkdirSync(profile,{recursive:true});
  fs.writeFileSync(path.join(profile,'user.js'), `user_pref("marionette.port", ${port});\nuser_pref("marionette.prefs.recommended", false);\nuser_pref("remote.prefs.recommended", false);\nuser_pref("app.update.disabledForTesting", false);\nuser_pref("browser.shell.checkDefaultBrowser", false);\nuser_pref("app.update.background.enabled", false);\nuser_pref("app.update.log", true);\nuser_pref("app.update.staging.enabled", ${process.env.ROSAVIO_PRODUCTION_TEST === "1"});\n`);
  if(options.testLanguage)fs.appendFileSync(path.join(profile,'user.js'), 'user_pref("intl.locale.requested", "' + options.testLanguage + '");\n');
  const browserEnv={...process.env};
  for(const key of ['ROSAVIO_SIGNING_PASSWORD','ROSAVIO_UPDATE_KEY','ROSAVIO_FLATPAK_SIGNING_KEY','ROSAVIO_FLATPAK_SIGNING_PASSWORD','GH_TOKEN','GITHUB_TOKEN'])delete browserEnv[key];
  // Firefox 159 requires explicit opt-in in the isolated automation child only.
  browserEnv.MOZ_REMOTE_ALLOW_SYSTEM_ACCESS='1';
  if(options.desktopEntry){if(process.platform!=='linux')throw Error('Desktop launch is Linux-only');delete browserEnv.MOZ_HEADLESS;}
  if(options.macApp){if(process.platform!=='darwin'||path.resolve(binary)!==path.join(path.resolve(options.macApp),'Contents/MacOS/rosavio'))throw Error('Matching native Mac app required');delete browserEnv.MOZ_HEADLESS;}
  const args=['-no-remote','-profile',profile,'--marionette','--remote-allow-system-access'];
  const proc=spawn(options.macApp?'open':options.desktopEntry?'gio':binary,options.macApp?['-n','-W','-a',options.macApp,'--args',...args]:options.desktopEntry?['launch',options.desktopEntry]:['-headless',...args],{env:browserEnv,stdio:['ignore','ignore','pipe']});
  let launchError;proc.on('error',error=>{launchError=error;});
  proc.stderr.on('data',data=>fs.appendFileSync(path.join(profile,'browser.log'),data));
  let socket, buffer=Buffer.alloc(0), sequence=0, queue=[], waiters=[];
  try {
  for(let i=0;i<(dynamic?450:200);i++){
    if(dynamic){
      if(launchError)throw launchError;
      if(proc.exitCode!==null||proc.signalCode)throw Error('Browser exited before connection: '+options.testLanguage+' '+(proc.signalCode||proc.exitCode));
      let raw='';
      try{raw=fs.readFileSync(activePort,'utf8').trim()}catch(e){if(e.code!=='ENOENT')throw e}
      if(!raw){await pause(200);continue;}
      if(!/^[1-9][0-9]{0,4}$/.test(raw)||Number(raw)>65535)throw Error('Invalid browser port');
      port=Number(raw);
    }
    try{socket=await new Promise((resolve,reject)=>{const sock=net.connect(port,'127.0.0.1',()=>resolve(sock));sock.once('error',reject)});break;}
    catch{if(launchError)throw launchError;await pause(200);}
  }
  if(!socket){
    if(dynamic)throw Object.assign(Error('Browser startup timeout: '+options.testLanguage+' portAssigned='+!!port),{code:'LOCALE_START_TIMEOUT'});
    proc.kill();throw Error('Browser did not open automation port');
  }
  socket.on('data',data=>{buffer=Buffer.concat([buffer,data]);while(true){const colon=buffer.indexOf(58);if(colon<0)return;const length=Number(buffer.subarray(0,colon));if(buffer.length<colon+1+length)return;const message=JSON.parse(buffer.subarray(colon+1,colon+1+length));buffer=buffer.subarray(colon+1+length);if(waiters.length)waiters.shift()(message);else queue.push(message);}});
  const receive=()=>queue.length?Promise.resolve(queue.shift()):new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Automation command timed out')),60000);waiters.push(value=>{clearTimeout(timer);resolve(value)});});
  const command=async(name,args={})=>{const id=++sequence, body=JSON.stringify([0,id,name,args]);socket.write(Buffer.byteLength(body)+':'+body);const message=await receive();if(message[2])throw Error(JSON.stringify(message[2]));return message[3];};
  await receive();
  await command('WebDriver:NewSession',{capabilities:{alwaysMatch:{acceptInsecureCerts:false}}});
  await command('Marionette:SetContext',{value:'chrome'});
  if (['win32','linux'].includes(process.platform) && process.env.ROSAVIO_UI_EXPECTED_BUILD) {
    const actual=(await command('WebDriver:ExecuteScript',{script:`
      return {id:Services.appinfo.appBuildID, profile:Services.dirsvc.get("ProfD",Ci.nsIFile).path,
        exe:Services.dirsvc.get("XREExeF",Ci.nsIFile).path,
        locked:!Services.policies.isAllowed("appUpdate")};`,args:[]})).value;
    const canonical=p=>process.platform==='win32'?fs.realpathSync.native(p).toLowerCase():fs.realpathSync.native(p);
    if (!actual?.locked || actual.id!==process.env.ROSAVIO_UI_EXPECTED_BUILD ||
        canonical(actual.profile)!==canonical(profile) || canonical(actual.exe)!==canonical(binary))
      throw Error('Unexpected '+(process.platform==='linux'?'Linux':'Windows')+' UI session: '+JSON.stringify(actual));
  }
  // A Flatpak PID belongs to its private namespace, not the host /proc tree.
  let desktopPID=options.desktopEntry&&!options.pidNamespace?(await command('WebDriver:ExecuteScript',{script:'return Services.appinfo.processID;',args:[]})).value:null;
  if(options.desktopEntry&&options.pidNamespace){const rows=execFileSync('flatpak',['ps','--columns=application,pid'],{encoding:'utf8'}).trim().split('\n').map(x=>x.trim().split(/\s+/)).filter(x=>x[0]==='io.github.aheinen1971_cmd.Rosavio');if(rows.length!==1||!/^\d+$/.test(rows[0][1]))throw Error('Cannot identify isolated Flatpak host process');desktopPID=Number(rows[0][1]);}
  return {proc,command,async script(script){return (await command('WebDriver:ExecuteAsyncScript',{script:`const done=arguments[arguments.length-1];(async()=>{${script}})().then(done,error=>done({error:String(error)}));`,args:[]})).value;},async close(){try{await command('Marionette:Quit',{flags:[options.orderlyQuit?'eAttemptQuit':'eForceQuit']});}catch{}socket.destroy();if(proc.exitCode===null)await new Promise(resolve=>{const timer=setTimeout(()=>{if(proc.exitCode===null)proc.kill();resolve();},10000);proc.once('exit',()=>{clearTimeout(timer);resolve();});});if(desktopPID){const alive=()=>{try{return fs.readFileSync('/proc/'+desktopPID+'/stat','utf8').split(') ')[1][0]!=='Z';}catch{return false;}};for(let i=0;i<100&&alive();i++)await pause(100);if(alive())throw Error('Desktop browser did not exit cleanly');}}};
  } catch(error) {
    // start() has not returned a session: callers cannot close its child/socket.
    if(socket)socket.destroy();
    if(proc.exitCode===null){proc.kill();await new Promise(resolve=>{const timer=setTimeout(resolve,3000);proc.once('exit',()=>{clearTimeout(timer);resolve();});});}
    if(dynamic && error.code==="LOCALE_START_TIMEOUT" && proc.exitCode===null && !proc.signalCode)throw Error("Browser did not stop after timeout");
    throw error;
  }
};
