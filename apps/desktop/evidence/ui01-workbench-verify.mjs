/**
 * UI-01 workbench interaction verification in a REAL Electron window.
 * Reuses the portable dev-launch pattern (explicit Vite server + Electron), CDP-driven.
 * Verifies: navigation, placeholders, collapse, context toggle, theme + persistence,
 * keyboard focus, no overflow, and captures six screenshots (3 sizes x light/dark).
 */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, appendFileSync, existsSync, readFileSync, unlinkSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const PROJ = resolve(SCRIPT_DIR, '..');
const EVID = join(PROJ, 'evidence');
const OUT = join(EVID, 'ui01-workbench-verify.jsonl');
const VPORT = 5189;
let PORT = 9345;
const NODE_EXE = process.execPath;
const VITE_BIN = resolve(PROJ, 'node_modules/vite/bin/vite.js');
const ELECTRON_EXE = resolve(PROJ, 'node_modules/electron/dist/electron.exe');
const FLAG = join(PROJ, 'CDP.flag');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
writeFileSync(OUT, '');
function rec(id, action, expected, actual, result, note) {
  results.push(result);
  const l = JSON.stringify({ id, action, expected, actual, result, ...(note ? { note } : {}), iso: new Date().toISOString() });
  console.log(l); appendFileSync(OUT, l + '\n');
}
let seq = 0;
function mk(ws) {
  const pending = new Map();
  ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { const x = pending.get(m.id); pending.delete(m.id); m.error ? x.rej(new Error(JSON.stringify(m.error))) : x.res(m.result); } });
  return (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
}
async function ev(cdp, expression) { const r = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); return r.result?.value; }
/** One native Tab via CDP (paired keyDown/keyUp) — never DOM dispatchEvent. */
async function tapTab(cdp, shift = false) {
  const modifiers = shift ? 8 : 0;
  const base = { key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, nativeVirtualKeyCode: 9 };
  await cdp('Input.dispatchKeyEvent', { type: 'keyDown', ...base, ...(modifiers ? { modifiers } : {}) });
  await cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...base, ...(modifiers ? { modifiers } : {}) });
  await sleep(80);
}
async function waitPage(t = 40000) { const t0 = Date.now(); while (Date.now() - t0 < t) { try { const l = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const p = l.find(x => x.type === 'page' && x.url && !x.url.startsWith('about:blank')); if (p) return p; } catch {} await sleep(400); } return null; }
function killOwn(pid) { if (!pid) return; try { execSync(`taskkill /F /PID ${pid} /T`, { stdio: 'ignore' }); } catch {} }

const flagExisted = existsSync(FLAG);
const priorFlag = flagExisted ? readFileSync(FLAG, 'utf8') : null;
const createdFlag = !flagExisted;
if (!flagExisted) writeFileSync(FLAG, String(PORT));
else { const v = String(priorFlag || '').trim(); if (/^\d+$/.test(v)) PORT = Number(v); } // respect existing flag
const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE; delete env.NODE_OPTIONS;

(async () => {
  const vite = spawn(NODE_EXE, [VITE_BIN, '--config', 'vite.renderer.config.ts', '--port', String(VPORT), '--strictPort'], { cwd: PROJ, stdio: ['ignore','pipe','pipe'], env });
  vite.stdout.on('data', d => process.stdout.write('[vite] ' + d)); vite.stderr.on('data', d => process.stderr.write('[vite-err] ' + d));
  for (let i = 0; i < 40; i++) { try { if ((await fetch(`http://localhost:${VPORT}/`)).ok) break; } catch {} await sleep(300); }
  const eEnv = { ...env, MAIN_WINDOW_VITE_DEV_SERVER_URL: `http://localhost:${VPORT}/`, MAIN_WINDOW_VITE_NAME: 'main_window' };
  const electron = spawn(ELECTRON_EXE, ['.'], { cwd: PROJ, stdio: ['ignore','pipe','pipe'], env: eEnv });
  electron.stdout.on('data', d => process.stdout.write('[electron] ' + d)); electron.stderr.on('data', d => process.stderr.write('[electron-err] ' + d));
  try {
    const page = await waitPage();
    if (!page) { rec('D0', 'Electron 启动', '页面存在', {}, 'FAIL'); throw new Error('no page'); }
    const ws = await new Promise((res, rej) => { const w = new WebSocket(page.webSocketDebuggerUrl); w.onopen = () => res(w); w.onerror = rej; });
    const cdp = mk(ws); await cdp('Runtime.enable'); await cdp('Page.enable');
    for (let i = 0; i < 60; i++) { if (await ev(cdp, `!!document.querySelector('[data-testid="workbench-shell"]')`)) break; await sleep(300); }

    // 1) initial workbench + title
    const initial = await ev(cdp, `({wb:!!document.querySelector('[data-testid="workbench"]'),title:document.querySelector('[data-testid="page-title"]')?.textContent,entries:document.querySelectorAll('[data-testid^="entry-"]').length,empty:!!document.querySelector('[data-testid="projects-empty"]')})`);
    rec('U1-workbench', '工作台首屏', '工作台存在/标题=工作台/入口卡片/真实空状态', initial, initial.wb && initial.title === '工作台' && initial.entries === 8 && initial.empty ? 'PASS' : 'FAIL');

    // 2) navigate to placeholder + title sync
    const nav = await ev(cdp, `(async()=>{document.querySelector('[data-testid="nav-image"]')?.click();await new Promise(r=>setTimeout(r,300));return {title:document.querySelector('[data-testid="page-title"]')?.textContent,ph:document.querySelector('[data-testid="placeholder-notice"]')?.textContent,active:document.querySelector('[data-testid="nav-image"]')?.getAttribute('aria-current')}})()`);
    rec('U2-navigate-placeholder', '点击"图像生成"导航', '标题同步/占位说明/选中态', nav, nav.title === '图像生成' && nav.ph?.includes('该模块尚未接入') && nav.active === 'page' ? 'PASS' : 'FAIL');

    // 3) back to workbench via sidebar
    const back = await ev(cdp, `(async()=>{document.querySelector('[data-testid="nav-workbench"]')?.click();await new Promise(r=>setTimeout(r,300));return document.querySelector('[data-testid="page-title"]')?.textContent})()`);
    rec('U3-back', '点击"工作台"导航', '返回工作台', { title: back }, back === '工作台' ? 'PASS' : 'FAIL');

    // 4) entry card -> placeholder
    const entry = await ev(cdp, `(async()=>{document.querySelector('[data-testid="entry-video"]')?.click();await new Promise(r=>setTimeout(r,300));return {title:document.querySelector('[data-testid="page-title"]')?.textContent,ph:!!document.querySelector('[data-testid="placeholder-notice"]')}})()`);
    rec('U4-entry-to-placeholder', '点击工作台"视频生成"入口', '进入对应占位页', entry, entry.title === '视频生成' && entry.ph ? 'PASS' : 'FAIL');

    // reset to workbench
    await ev(cdp, `(async()=>{document.querySelector('[data-testid="nav-workbench"]')?.click();await new Promise(r=>setTimeout(r,250))})()`);

    // 5) collapse nav
    const collapse = await ev(cdp, `(async()=>{const before=document.querySelector('[data-testid="sidebar"]')?.getBoundingClientRect().width;document.querySelector('[data-testid="nav-collapse-toggle"]')?.click();await new Promise(r=>setTimeout(r,350));const after=document.querySelector('[data-testid="sidebar"]')?.getBoundingClientRect().width;const label=document.querySelector('[data-testid="nav-collapse-toggle"]')?.getAttribute('aria-label');return {before,after,label}})()`);
    rec('U5-collapse', '折叠/展开左侧导航', '宽度从~224→~64后再展开', collapse, collapse.before > 200 && collapse.after < 80 ? 'PASS' : 'FAIL');
    const expand = await ev(cdp, `(async()=>{document.querySelector('[data-testid="nav-collapse-toggle"]')?.click();await new Promise(r=>setTimeout(r,350));return document.querySelector('[data-testid="sidebar"]')?.getBoundingClientRect().width})()`);
    rec('U6-expand', '展开导航', '宽度恢复', { width: expand }, expand > 200 ? 'PASS' : 'FAIL');

    // 6) context panel toggle
    const ctx = await ev(cdp, `(async()=>{const before=!!document.querySelector('[data-testid="context-panel"]');document.querySelector('[data-testid="context-toggle"]')?.click();await new Promise(r=>setTimeout(r,250));const hidden=!document.querySelector('[data-testid="context-panel"]');document.querySelector('[data-testid="context-toggle"]')?.click();await new Promise(r=>setTimeout(r,250));const back=!!document.querySelector('[data-testid="context-panel"]');return {before,hidden,back}})()`);
    rec('U7-context-toggle', '右侧面板显示/隐藏', '可隐藏并恢复', ctx, ctx.before && ctx.hidden && ctx.back ? 'PASS' : 'FAIL');

    // 7) theme toggle + persistence (reload)
    const theme = await ev(cdp, `(async()=>{const before=document.documentElement.classList.contains('dark');document.querySelector('[data-testid="theme-toggle"]')?.click();await new Promise(r=>setTimeout(r,250));const after=document.documentElement.classList.contains('dark');return {before,after,stored:localStorage.getItem('jyos.ui.theme')}})()`);
    rec('U8-theme-toggle', '浅色/深色主题切换', 'class 切换且 localStorage 保存', theme, theme.before !== theme.after && theme.stored === (theme.after ? 'dark' : 'light') ? 'PASS' : 'FAIL');
    await cdp('Page.reload'); await sleep(1500);
    for (let i = 0; i < 40; i++) { if (await ev(cdp, `!!document.querySelector('[data-testid="workbench-shell"]')`)) break; await sleep(200); }
    const persisted = await ev(cdp, `({dark:document.documentElement.classList.contains('dark'),expected:${theme.after}})`);
    rec('U9-theme-persist', '刷新后主题偏好保留', 'dark 状态与刷新前一致', persisted, persisted.dark === persisted.expected ? 'PASS' : 'FAIL');

    // 8) focus / overflow / icon labels
    const a11y = await ev(cdp, `({unlabeled:[...document.querySelectorAll('button')].filter(b=>!b.textContent.trim()&&!b.getAttribute('aria-label')).length,overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth})`);
    rec('U10-a11y-layout', '可访问名称与横向溢出', '无未命名按钮/无横向滚动', a11y, a11y.unlabeled === 0 && a11y.overflow === false ? 'PASS' : 'FAIL');

    // 9) breadcrumb group resolved dynamically from NAV_GROUPS (4 representative pages)
    const breadcrumbCases = [
      ['workbench', '工作台', '工作区'],
      ['agent', 'Agent', '智能与扩展'],
      ['assets', '资产库', '资源'],
      ['settings', '设置', '系统']
    ];
    let bcPass = 0;
    for (const [id, title, expectedGroup] of breadcrumbCases) {
      const r = await ev(cdp, `(async()=>{document.querySelector('[data-testid="nav-${id}"]')?.click();await new Promise(r=>setTimeout(r,220));return {title:document.querySelector('[data-testid="page-title"]')?.textContent,group:document.querySelector('[data-testid="breadcrumb-group"]')?.textContent}})()`);
      const ok = r.title === title && r.group === expectedGroup;
      if (ok) bcPass++;
      rec('U11-breadcrumb-'+id, `导航到"${title}"检查面包屑分组`, `分组=${expectedGroup}`, r, ok ? 'PASS' : 'FAIL');
    }
    rec('U11-breadcrumb-summary', '面包屑分组汇总', '4/4 正确', { pass: bcPass, total: breadcrumbCases.length }, bcPass === breadcrumbCases.length ? 'PASS' : 'FAIL');

    // 10) keyboard focus: native Tab through sidebar / toolbar / entry cards, visible indicator
    // Return to workbench and reset focus to document start.
    await ev(cdp, `(async()=>{document.querySelector('[data-testid="nav-workbench"]')?.click();document.body.focus();await new Promise(r=>setTimeout(r,250))})()`);
    const focusSamples = [];
    const maxTabs = 40;
    for (let i = 0; i < maxTabs; i++) {
      await tapTab(cdp);
      const s = await ev(cdp, `(()=>{const a=document.activeElement;if(!a||a===document.body)return {tag:a?.tagName||'none'};const cs=getComputedStyle(a);return {tag:a.tagName,text:(a.textContent||'').trim().slice(0,16),testid:a.getAttribute('data-testid')||'',label:a.getAttribute('aria-label')||'',visible:a.matches(':focus-visible'),outline:cs.outlineStyle!=='none'&&parseFloat(cs.outlineWidth)>0,ring:cs.boxShadow&&cs.boxShadow!=='none'}})()`);
      focusSamples.push(s);
      if (s.testid === 'context-toggle' && focusSamples.some(x => x.testid && x.testid.startsWith('entry-'))) break;
    }
    const has = (pred) => focusSamples.some(pred);
    const navFocus = has(s => s.testid && s.testid.startsWith('nav-') && s.visible);
    const toolbarFocus = has(s => s.testid === 'theme-toggle' && s.visible) && has(s => s.testid === 'context-toggle' && s.visible);
    const entryFocus = has(s => s.testid && s.testid.startsWith('entry-') && s.visible);
    const visibleIndicator = focusSamples.filter(s => s.visible).length > 0 && has(s => s.visible && (s.outline || s.ring));
    const noLoss = focusSamples.filter(s => s.tag !== 'none').length === focusSamples.length;
    rec('U12-keyboard-nav', '原生 Tab 到达导航按钮', '导航项可聚焦且 :focus-visible', { navFocus, samples: focusSamples.filter(s => s.testid && s.testid.startsWith('nav-')).slice(0,3) }, navFocus ? 'PASS' : 'FAIL');
    rec('U13-keyboard-toolbar', '原生 Tab 到达顶部主题/上下文按钮', '两个图标按钮可聚焦', { toolbarFocus, samples: focusSamples.filter(s => s.testid === 'theme-toggle' || s.testid === 'context-toggle') }, toolbarFocus ? 'PASS' : 'FAIL');
    rec('U14-keyboard-entry', '原生 Tab 到达工作台入口卡片', '入口卡片可聚焦且 :focus-visible', { entryFocus, samples: focusSamples.filter(s => s.testid && s.testid.startsWith('entry-')).slice(0,3) }, entryFocus ? 'PASS' : 'FAIL');
    rec('U15-keyboard-visible', '焦点可见指示', '焦点元素有 outline 或 ring', { visibleIndicator, focusedCount: focusSamples.filter(s => s.visible).length }, visibleIndicator ? 'PASS' : 'FAIL');
    rec('U16-keyboard-no-loss', '键盘焦点链连续', 'Tab 序列中无焦点丢失到 body', { noLoss, total: focusSamples.length, lost: focusSamples.filter(s => s.tag === 'none').length }, noLoss ? 'PASS' : 'FAIL');

    // 9) six screenshots: 3 sizes x light/dark
    const currentDark = await ev(cdp, `document.documentElement.classList.contains('dark')`);
    for (const [w, h, label] of [[1920,1080,'1920x1080'],[1366,768,'1366x768'],[1280,720,'1280x720']]) {
      for (const dark of [false, true]) {
        await cdp('Emulation.setDeviceMetricsOverride', { width:w, height:h, deviceScaleFactor:1, mobile:false });
        await ev(cdp, `document.documentElement.classList.toggle('dark',${dark})`);
        await sleep(500);
        const shot = await cdp('Page.captureScreenshot', { format:'png', captureBeyondViewport:false });
        const name = `ui01-workbench-${label}-${dark?'dark':'light'}`;
        const buf = Buffer.from(shot.data,'base64'); writeFileSync(join(EVID,name+'.png'),buf);
        rec('SHOT-'+name,'真实 Electron 工作台截图','PNG 已保存',{w,h,theme:dark?'dark':'light',bytes:buf.length},'PASS');
      }
    }
    // restore original theme
    await ev(cdp, `document.documentElement.classList.toggle('dark',${currentDark})`);
    ws.close();
  } catch (e) { rec('ERROR','脚本执行','无异常',String(e),'FAIL'); }
  finally {
    killOwn(electron.pid); killOwn(vite.pid);
    // Only remove the flag this script created. A pre-existing CDP.flag is never
    // overwritten, rewritten, or deleted (read-only at startup).
    if (createdFlag) { try { unlinkSync(FLAG); } catch {} }
    const tally = results.reduce((a,r)=>(a[r]=(a[r]||0)+1,a),{});
    appendFileSync(OUT, JSON.stringify({id:'SUITE_RESULT',...tally,timestamp:new Date().toISOString()})+'\n');
    console.log('SUITE_RESULT '+JSON.stringify(tally));
    if ((tally.FAIL||0)>0) process.exitCode=1;
  }
})();
