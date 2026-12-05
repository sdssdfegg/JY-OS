const path=require('node:path'),fs=require('node:fs');const {app,utilityProcess}=require('electron');
app.whenReady().then(()=>{
 const entry=path.join(__dirname,'..','.vite','build','db-worker.cjs');
 const w=utilityProcess.fork(entry,[],{cwd:path.dirname(entry),env:{...process.env,JYOS_USER_DATA:path.join(__dirname,'..','..','..','tests','phase1-diag-data')}});
 w.on('message',m=>console.log('MSG',JSON.stringify(m)));
 w.on('exit',c=>{console.log('EXIT',c);app.quit();});
 setTimeout(()=>{console.log('sending open'); w.postMessage({id:'x1',op:'open'});},1000);
 setTimeout(()=>{console.log('timeout kill'); w.kill();app.quit();},8000);
});
