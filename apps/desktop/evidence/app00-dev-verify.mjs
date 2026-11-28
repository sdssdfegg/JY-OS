/**
 * APP-00 dev-mode runtime verification (explicit Vite renderer server).
 * Forge's Vite plugin did not launch its renderer dev server in this non-TTY shell,
 * so we start Vite explicitly and inject the standard MAIN_WINDOW_VITE_DEV_SERVER_URL
 * env var that Forge would normally provide. Product code unchanged.
 */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, appendFileSync } from 'node:fs';
const PROJ='D:/源码开发/JY-OS/apps/desktop';
const EVID=PROJ+'/evidence';
const OUT=EVID+'/app00-dev-verify.jsonl';
const PORT=9344, VPORT=5188;
writeFileSync(OUT,'');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const results=[];
function rec(id,action,expected,actual,result,note){results.push(result);const l=JSON.stringify({id,action,expected,actual,result,...(note?{note}:{}),iso:new Date().toISOString()});console.log(l);appendFileSync(OUT,l+'\n');}
let seq=0;
function mk(ws){const p=new Map();ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&p.has(m.id)){const x=p.get(m.id);p.delete(m.id);m.error?x.rej(new Error(JSON.stringify(m.error))):x.res(m.result)}});return (m,params={})=>new Promise((res,rej)=>{const id=++seq;p.set(id,{res,rej});ws.send(JSON.stringify({id,method:m,params}))})}
async function ev(cdp,x){const r=await cdp('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});return r.result?.value}
async function waitPage(t=40000){const t0=Date.now();while(Date.now()-t0<t){try{const l=await(await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();const pg=l.find(x=>x.type==='page'&&x.url&&!x.url.startsWith('about:blank'));if(pg)return pg}catch{}await sleep(400)}return null}
const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;delete env.NODE_OPTIONS;
const NODE_BIN='C:/Users/Windows/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/corepack/shims/pnpm.cmd';
(async()=>{
  writeFileSync(PROJ+'/CDP.flag',String(PORT));
  // Start Vite renderer dev server explicitly (Forge would normally do this).
  const vite=spawn(NODE_BIN,['exec','vite','--config','vite.renderer.config.ts','--port',String(VPORT),'--strictPort'],{cwd:PROJ,stdio:['ignore','pipe','pipe'],env,shell:true});
  vite.stdout.on('data',d=>process.stdout.write('[vite] '+d));
  vite.stderr.on('data',d=>process.stderr.write('[vite-err] '+d));
  let viteReady=false;
  for(let i=0;i<40;i++){try{const r=await fetch(`http://localhost:${VPORT}/`);if(r.ok){viteReady=true;break}}catch{}await sleep(300)}
  if(!viteReady){rec('V0-vite-server','启动 Vite renderer dev server','端口可访问',{},'FAIL');}
  // Start Electron main directly with Forge-provided env vars.
  const eEnv={...env,'MAIN_WINDOW_VITE_DEV_SERVER_URL':`http://localhost:${VPORT}/`,'MAIN_WINDOW_VITE_NAME':'main_window'};
  const electron=spawn(PROJ+'/node_modules/electron/dist/electron.exe',['.'],{cwd:PROJ,stdio:['ignore','pipe','pipe'],env:eEnv});
  let stdout='';electron.stdout.on('data',d=>{const s=d.toString();stdout+=s;process.stdout.write('[electron] '+s)});
  electron.stderr.on('data',d=>process.stderr.write('[electron-err] '+d));
  try{
    const page=await waitPage();
    if(!page){rec('D0-electron-launch','启动 Electron 主进程','页面目标存在',{},'FAIL');throw new Error('no page')}
    const ws=await new Promise((res,rej)=>{const w=new WebSocket(page.webSocketDebuggerUrl);w.onopen=()=>res(w);w.onerror=rej});
    const cdp=mk(ws);await cdp('Runtime.enable');await cdp('Page.enable');
    let mounted=false;for(let i=0;i<60;i++){mounted=await ev(cdp,`!!document.querySelector('[data-app00-ready="mounted"]')`);if(mounted)break;await sleep(300)}
    rec('D1-renderer-mount','Electron 中 Renderer 挂载','[data-app00-ready=mounted] 存在',{mounted,url:page.url},mounted?'PASS':'FAIL');
    await sleep(600);
    const autoPing=await ev(cdp,`({attr:document.querySelector('[data-ping-result]')?.getAttribute('data-ping-result'),text:document.querySelector('[data-testid="ping-result"]')?.textContent})`);
    rec('D2-auto-ping','挂载后自动 Ping','data-ping-result=ok 且显示 pong',autoPing,autoPing?.attr==='ok'&&autoPing?.text?.includes('pong')?'PASS':'FAIL');
    const manual=await ev(cdp,`(async()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('发送 Ping'));if(!b)return{found:false};b.click();await new Promise(r=>setTimeout(r,500));return{found:true,text:document.querySelector('[data-testid="ping-result"]')?.textContent}})()`);
    rec('D3-manual-ping','点击"发送 Ping"按钮','IPC 往返成功',manual,manual?.found&&manual?.text?.includes('pong')?'PASS':'FAIL');
    const apiKeys=await ev(cdp,`Object.keys(window.jyosDesktop||{})`);
    rec('S1-minimal-api','window.jyosDesktop 暴露面','仅 ping',{apiKeys},JSON.stringify(apiKeys)==='["ping"]'?'PASS':'FAIL');
    const leak=await ev(cdp,`({require:typeof window.require,process:typeof window.process,ipc:typeof window.ipcRenderer})`);
    rec('S2-no-node-leak','Renderer 无 Node/ipcRenderer 泄漏','三者 undefined',leak,Object.values(leak).every(v=>v==='undefined')?'PASS':'FAIL');
    const unknownIpc=await ev(cdp,`({hasInvoke:typeof(window.jyosDesktop||{}).invoke,hasSend:typeof(window.jyosDesktop||{}).send})`);
    rec('S3-no-generic-invoke','无通用 invoke(channel)','无 invoke/send',unknownIpc,unknownIpc.hasInvoke==='undefined'&&unknownIpc.hasSend==='undefined'?'PASS':'FAIL');
    const beforeNav=await ev(cdp,`location.href`);
    await ev(cdp,`try{location.href='https://example.com/'}catch(e){}`);await sleep(700);
    const afterNav=await ev(cdp,`location.href`);
    rec('S4-unknown-navigation-blocked','跳转到未知外部 URL','URL 未改变',{before:beforeNav,after:afterNav},beforeNav===afterNav?'PASS':'FAIL');
    const newWin=await ev(cdp,`(async()=>{const w=window.open('https://example.com','_blank');await new Promise(r=>setTimeout(r,500));return w===null})()`);
    rec('S5-new-window-denied','window.open 新窗口','返回 null',{returned:newWin},newWin===true?'PASS':'FAIL');
    for(const[w,h,name]of[[1920,1080,'app00-dev-1920x1080'],[1366,768,'app00-dev-1366x768'],[1280,720,'app00-dev-1280x720']]){
      await cdp('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});await sleep(500);
      const r=await cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
      const buf=Buffer.from(r.data,'base64');writeFileSync(EVID+'/'+name+'.png',buf);
      rec('SHOT-'+name,'真实 Electron 窗口截图','PNG 已保存',{w,h,bytes:buf.length},'PASS');
    }
    ws.close();
  }catch(e){rec('ERROR','脚本执行','无异常',String(e),'FAIL')}
  finally{
    try{execSync(`taskkill /F /PID ${electron.pid} /T`,{stdio:'ignore'})}catch{}
    try{execSync(`taskkill /F /PID ${vite.pid} /T`,{stdio:'ignore'})}catch{}
    try{execSync('taskkill /F /IM electron.exe /T',{stdio:'ignore'})}catch{}
    const tally=results.reduce((a,r)=>(a[r]=(a[r]||0)+1,a),{});
    const summary={...tally,devStdoutHasMount:stdout.includes('RENDERER_MOUNTED'),devStdoutHasPing:stdout.includes('PING_RESULT')};
    appendFileSync(OUT,JSON.stringify({id:'SUITE_RESULT',...summary,timestamp:new Date().toISOString()})+'\n');
    console.log('SUITE_RESULT '+JSON.stringify(summary));
    if((tally.FAIL||0)>0)process.exitCode=1;
  }
})();
