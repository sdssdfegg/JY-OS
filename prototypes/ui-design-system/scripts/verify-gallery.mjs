/**
 * UI-00-R1B gallery verification via Edge headless + CDP (no test dependencies).
 * Captures light/dark screenshots at 1920x1080 and 1366x768, and checks interactions.
 * R1B-01 C: any FAIL / page-load failure / exception => non-zero exit code.
 * Paths derived from import.meta.url (portable; no hard-coded D:/源码开发/JY-OS).
 */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, appendFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const PROTOTYPE_DIR = resolve(SCRIPT_DIR, '..');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL = 'http://127.0.0.1:5189/';
const OUT = resolve(PROTOTYPE_DIR, 'docs/evidence');
const LOG = resolve(OUT, 'ui-00-r1b-gallery-verify.jsonl');
writeFileSync(LOG, '');
const tally = { PASS: 0, FAIL: 0 };
function rec(tag, o) {
  const l = JSON.stringify({ tag, ...o, iso: new Date().toISOString() });
  console.log(l); appendFileSync(LOG, l + '\n');
  // Only interaction tests carry a `pass` field; informational records (screenshot,
  // sections, layout_sanity) are not assertions and are not counted.
  if (typeof o.pass === 'boolean') tally[o.pass ? 'PASS' : 'FAIL']++;
}
function fail(tag, detail) { rec(tag, { ...detail, pass: false }); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
let seq = 0;
function mk(ws, onEvent) {
  const pending = new Map();
  ws.addEventListener('message', e => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { const x = pending.get(m.id); pending.delete(m.id); m.error ? x.rej(new Error(JSON.stringify(m.error))) : x.res(m.result); }
    else if (m.method && onEvent) onEvent(m);
  });
  return (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
}
async function ev(cdp, expression) { const r = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) return { __error: r.exceptionDetails.text }; return r.result?.value; }
async function connect(wsUrl) { const ws = await new Promise((res, rej) => { const w = new WebSocket(wsUrl); w.onopen = () => res(w); w.onerror = rej; }); return ws; }
async function screenshot(cdp, name) { const r = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }); writeFileSync(`${OUT}/${name}.png`, Buffer.from(r.data, 'base64')); rec('screenshot', { name, path: `docs/evidence/${name}.png` }); }

(async () => {
  const profile = 'C:/Temp/ui00-edge-profile';
  const port = 9337;
  const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE; delete env.NODE_OPTIONS;
  const edge = spawn(EDGE, [
    `--headless=new`, `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
    `--no-first-run`, `--disable-gpu`, `--hide-scrollbars`, `--window-size=1920,1080`, URL
  ], { stdio: 'ignore', env });
  try {
    let target = null; const t0 = Date.now();
    while (Date.now() - t0 < 30000) {
      try { const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); target = list.find(x => x.type === 'page' && x.url.includes('5189')); if (target) break; } catch {}
      await sleep(400);
    }
    if (!target) { fail('no_target', { error: 'no page target' }); throw new Error('no page target'); }
    const ws = await connect(target.webSocketDebuggerUrl);
    const cdp = mk(ws);
    await cdp('Runtime.enable'); await cdp('Page.enable');

    async function setViewport(w, h) { await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }); await sleep(600); }
    async function setDark(on) { await ev(cdp, `document.documentElement.classList.toggle('dark', ${on})`); await sleep(500); }
    async function ready() { for (let i = 0; i < 40; i++) { if (await ev(cdp, `!!document.querySelector('h2')`)) return true; await sleep(200); } return false; }

    const pageReady = await ready();
    rec('page_loaded', { ready: pageReady, title: await ev(cdp, 'document.title'), pass: pageReady });
    if (!pageReady) throw new Error('React page did not mount');
    const sections = await ev(cdp, `[...document.querySelectorAll('section')].map(s=>s.id)`);
    rec('sections', { ids: sections, count: Array.isArray(sections) ? sections.length : 0, pass: Array.isArray(sections) && sections.length >= 8 });

    // Screenshots: 1920x1080 light/dark, 1366x768 light/dark
    await setViewport(1920, 1080); await setDark(false); await screenshot(cdp, 'ui-00-1920x1080-light');
    await setDark(true); await screenshot(cdp, 'ui-00-1920x1080-dark');
    await setViewport(1366, 768); await setDark(false); await screenshot(cdp, 'ui-00-1366x768-light');
    await setDark(true); await screenshot(cdp, 'ui-00-1366x768-dark');
    await setDark(false); await setViewport(1920, 1080);

    // -- Interactions --
    // Theme toggle button
    const themeBtn = await ev(cdp, `!!document.querySelector('button[aria-label="切换到深色主题"]')`);
    await ev(cdp, `document.querySelector('button[aria-label="切换到深色主题"]')?.click()`); await sleep(300);
    const darkOn = await ev(cdp, `document.documentElement.classList.contains('dark')`);
    rec('T_theme_toggle', { buttonFound: themeBtn, darkOn, pass: themeBtn && darkOn });
    await ev(cdp, `document.querySelector('button[aria-label="切换到浅色主题"]')?.click()`); await sleep(300);

    // Tabs: click 详情 and check panel content
    const tabsOk = await ev(cdp, `(async()=>{
      const tabs=[...document.querySelectorAll('[role="tab"]')];
      const t=tabs.find(x=>x.textContent.includes('详情'));
      if(!t) return {found:false};
      t.click(); await new Promise(r=>setTimeout(r,300));
      const active=tabs.find(x=>x.getAttribute('aria-selected')==='true');
      return {found:true, active:active?.textContent, hasPanel:document.body.innerText.includes('详情内容区')};
    })()`);
    rec('T_tabs', { ...tabsOk, pass: tabsOk.found && tabsOk.hasPanel });

    // Dialog: open, check focus, Escape close, focus return
    const dialog = await ev(cdp, `(async()=>{
      const btn=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('打开对话框'));
      if(!btn) return {found:false};
      btn.focus(); btn.click(); await new Promise(r=>setTimeout(r,400));
      const dlg=document.querySelector('[role="dialog"]');
      const opened=!!dlg;
      const focusInside=dlg ? dlg.contains(document.activeElement) : false;
      document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
      window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
      await new Promise(r=>setTimeout(r,400));
      const closed=!document.querySelector('[role="dialog"]');
      const focusReturned=document.activeElement===btn;
      return {found:true, opened, focusInside, closed, focusReturned};
    })()`);
    rec('T_dialog', { ...dialog, pass: dialog.found && dialog.opened && dialog.focusInside && dialog.closed && dialog.focusReturned, note: 'Smoke check uses DOM Escape dispatch only; authoritative native keyboard evidence is r1-keyboard.mjs (CDP Input.dispatchKeyEvent)' });

    // Menu: keyboard open via click, item exists
    const menu = await ev(cdp, `(async()=>{
      const btn=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('操作菜单'));
      if(!btn) return {found:false};
      btn.click(); await new Promise(r=>setTimeout(r,300));
      const items=[...document.querySelectorAll('[role="menuitem"]')].map(x=>x.textContent);
      document.body.click(); await new Promise(r=>setTimeout(r,200));
      return {found:true, items};
    })()`);
    rec('T_menu', { ...menu, pass: menu.found && Array.isArray(menu.items) && menu.items.length > 0 });

    // Form controls: input + checkbox + switch + select
    const form = await ev(cdp, `(async()=>{
      const inputs=[...document.querySelectorAll('input')].filter(x=>x.type!=='checkbox');
      const inp=inputs.find(x=>x.placeholder && x.placeholder.includes('商品主图'));
      if(inp){inp.focus(); inp.value='测试任务'; inp.dispatchEvent(new Event('input',{bubbles:true}));}
      const cb=document.querySelector('input[type="checkbox"]'); if(cb) cb.click();
      const sw=document.querySelector('button[role="switch"]'); if(sw) sw.click();
      await new Promise(r=>setTimeout(r,200));
      return {typed: inp?.value, switchChecked: sw?.getAttribute('aria-checked')};
    })()`);
    rec('T_forms', { ...form, pass: form.typed === '测试任务' && form.switchChecked === 'true' });

    // R1-05: Dialog footer cancel/confirm really close the dialog
    const dlgFooter = await ev(cdp, `(async()=>{
      const open=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('打开对话框'));
      if(!open) return {found:false};
      open.click(); await new Promise(r=>setTimeout(r,350));
      const opened=!!document.querySelector('[role="dialog"]');
      const cancel=[...document.querySelectorAll('[role="dialog"] button')].find(x=>x.textContent.trim()==='取消');
      if(cancel){cancel.click();await new Promise(r=>setTimeout(r,350));}
      const closedAfterCancel=!document.querySelector('[role="dialog"]');
      // reopen and confirm
      open.click(); await new Promise(r=>setTimeout(r,350));
      const confirm=[...document.querySelectorAll('[role="dialog"] button')].find(x=>x.textContent.includes('确认删除'));
      if(confirm){confirm.click();await new Promise(r=>setTimeout(r,350));}
      const closedAfterConfirm=!document.querySelector('[role="dialog"]');
      return {found:true, opened, closedAfterCancel, closedAfterConfirm};
    })()`);
    rec('T_dialog_footer_actions', { ...dlgFooter, pass: dlgFooter.found && dlgFooter.opened && dlgFooter.closedAfterCancel && dlgFooter.closedAfterConfirm });

    // Toast trigger
    const toast = await ev(cdp, `(async()=>{
      const btn=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('触发成功 Toast'));
      if(!btn) return {found:false};
      btn.click(); await new Promise(r=>setTimeout(r,300));
      return {found:true, shown: !!document.querySelector('[role="status"]'), text: document.querySelector('[role="status"]')?.innerText};
    })()`);
    rec('T_toast', { ...toast, pass: toast.found && toast.shown });

    // Overflow / truncation sanity
    rec('layout_sanity', await ev(cdp, `({scrollW:document.documentElement.scrollWidth, clientW:document.documentElement.clientWidth, bodyText:document.body.innerText.length})`));

    ws.close();
  } catch (e) { fail('verify_error', { error: String(e) }); }
  finally {
    // cleanup only; FAIL already recorded must propagate as non-zero exit code.
    try { execSync(`taskkill /F /PID ${edge.pid} /T`, { stdio: 'ignore' }); } catch {}
    const summary = { ...tally, timestamp: new Date().toISOString() };
    appendFileSync(LOG, JSON.stringify({ tag: 'SUITE_RESULT', ...summary }) + '\n');
    console.log('SUITE_RESULT ' + JSON.stringify(summary));
    if (tally.FAIL > 0) process.exitCode = 1;
  }
})();
