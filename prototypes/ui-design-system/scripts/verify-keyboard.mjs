/** UI-00 keyboard/focus verification with NATIVE key events via CDP Input.dispatchKeyEvent. */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, appendFileSync } from 'node:fs';
const EDGE='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', URL='http://127.0.0.1:5189/', PORT=9340;
const OUT='D:/源码开发/JY-OS/prototypes/ui-design-system/docs/evidence/ui-00-keyboard.jsonl';
writeFileSync(OUT,'');
function rec(tag,o){const l=JSON.stringify({tag,...o,iso:new Date().toISOString()});console.log(l);appendFileSync(OUT,l+'\n')}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;delete env.NODE_OPTIONS;
 const e=spawn(EDGE,[`--headless=new`,`--remote-debugging-port=${PORT}`,`--user-data-dir=C:/Temp/ui00-kb-profile`,`--no-first-run`,`--disable-gpu`,URL],{stdio:'ignore',env});
 try{
  let t=null;for(let i=0;i<40;i++){try{const l=await(await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();t=l.find(x=>x.type==='page'&&x.url.includes('5189'));if(t)break}catch{}await sleep(300)}
  const ws=await new Promise((res,rej)=>{const w=new WebSocket(t.webSocketDebuggerUrl);w.onopen=()=>res(w);w.onerror=rej});
  let seq=0;const p=new Map();
  ws.addEventListener('message',ev=>{const m=JSON.parse(ev.data);if(m.id&&p.has(m.id)){p.get(m.id)(m.result);p.delete(m.id)}});
  const cdp=(method,params={})=>new Promise(r=>{const id=++seq;p.set(id,r);ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});return r.result?.value};
  const key=async(type,key,code,keyCode,text)=>{
    const params={type,key,code,windowsVirtualKeyCode:keyCode,nativeVirtualKeyCode:keyCode};
    if(text) params.text=text;
    return cdp('Input.dispatchKeyEvent',params);
  };
  await cdp('Runtime.enable');await cdp('Page.enable');
  for(let i=0;i<40;i++){if(await ev(`!!document.querySelector('h2')`))break;await sleep(200)}
  await cdp('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false});

  // Dialog: focus trigger, open with native Enter, check focus, native Escape, focus return
  const d1=await ev(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('打开对话框'));if(!b)return null;b.focus();return document.activeElement===b})()`);
  await key('keyDown','Enter','Enter',13,'\r'); await key('keyUp','Enter','Enter',13); await sleep(500);
  const d2=await ev(`(()=>{const d=document.querySelector('[role="dialog"]');return {opened:!!d,focusInside:d?d.contains(document.activeElement):false}})()`);
  await key('keyDown','Escape','Escape',27); await key('keyUp','Escape','Escape',27); await sleep(500);
  const d3=await ev(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('打开对话框'));return {closed:!document.querySelector('[role="dialog"]'),focusReturned:document.activeElement===b}})()`);
  rec('T_dialog_native_keyboard',{triggerFocused:d1,...d2,...d3,pass:d1&&d2.opened&&d2.focusInside&&d3.closed&&d3.focusReturned});

  // Menu: native Enter to open, ArrowDown highlight, Enter select, Escape
  const m1=await ev(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('操作菜单'));if(!b)return null;b.focus();return document.activeElement===b})()`);
  await key('keyDown','Enter','Enter',13,'\r'); await key('keyUp','Enter','Enter',13); await sleep(400);
  const m2=await ev(`(()=>{const items=[...document.querySelectorAll('[role="menuitem"]')];return {opened:items.length>0,active:document.activeElement?.textContent?.slice(0,20)}})()`);
  await key('keyDown','ArrowDown','ArrowDown',40); await key('keyUp','ArrowDown','ArrowDown',40); await sleep(200);
  const m3=await ev(`(()=>({highlighted:document.activeElement?.textContent?.slice(0,20)}))()`);
  await key('keyDown','Escape','Escape',27); await key('keyUp','Escape','Escape',27); await sleep(300);
  const m4=await ev(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('操作菜单'));return {closed:![...document.querySelectorAll('[role="menuitem"]')].length,focusReturned:document.activeElement===b}})()`);
  rec('T_menu_native_keyboard',{triggerFocused:m1,...m2,...m3,...m4});

  // Tab traversal: from first focusable, ensure focus moves and stays visible (outline ring)
  await ev(`document.querySelector('button')?.focus()`);
  const t1=await ev(`document.activeElement?.textContent?.slice(0,20)`);
  await key('keyDown','Tab','Tab',9); await key('keyUp','Tab','Tab',9); await sleep(150);
  const t2=await ev(`document.activeElement?.textContent?.slice(0,20)`);
  rec('T_tab_traversal',{from:t1,to:t2,moved:t1!==t2,pass:t1!==t2});
  ws.close();
 }catch(err){rec('kb_error',{error:String(err)})}
 finally{try{execSync(`taskkill /F /PID ${e.pid} /T`,{stdio:'ignore'})}catch{};setTimeout(()=>process.exit(0),800)}
})();
