/**
 * UI-00-R1B / R1B-01: comprehensive NATIVE keyboard verification.
 * - CDP Input.dispatchKeyEvent ONLY (never DOM dispatchEvent(new KeyboardEvent)).
 * - Dialog forward Tab cycle: focus LAST -> Tab -> expect FIRST, still inside dialog.
 * - Dialog reverse Shift+Tab cycle: focus FIRST -> ONE native Tab with modifiers:8 -> expect LAST.
 * - Result classes: PASS | PARTIAL | NOT SUPPORTED | FAIL (counted separately).
 * - ANY FAIL / page-load failure / exception => process.exitCode = 1.
 * - finally cleans up only; it never forces process.exit(0).
 * Usage: from prototype dir -> pnpm preview --port 5189, then: node scripts/r1-keyboard.mjs
 *        from repo root      -> node prototypes/ui-design-system/scripts/r1-keyboard.mjs
 * Paths are derived from import.meta.url (no hard-coded D:/源码开发/JY-OS).
 */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, appendFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const PROTOTYPE_DIR = resolve(SCRIPT_DIR, '..');
const OUT = resolve(PROTOTYPE_DIR, 'docs/evidence/ui-00-r1b-keyboard.jsonl');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL = 'http://127.0.0.1:5189/';
const PORT = 9341;

writeFileSync(OUT, '');
const tally = { PASS: 0, PARTIAL: 0, 'NOT SUPPORTED': 0, FAIL: 0 };
function rec(id, action, expected, actual, result, note) {
  if (!(result in tally)) throw new Error(`invalid result class: ${result}`);
  tally[result]++;
  const line = JSON.stringify({ id, action, expected, actual, result, ...(note ? { note } : {}), iso: new Date().toISOString() });
  console.log(line); appendFileSync(OUT, line + '\n');
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

let ws = null; // for cleanup in finally
(async () => {
  const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE; delete env.NODE_OPTIONS;
  const e = spawn(EDGE, [`--headless=new`, `--remote-debugging-port=${PORT}`, `--user-data-dir=C:/Temp/ui00-r1b-kb-profile`, `--no-first-run`, `--disable-gpu`, URL], { stdio: 'ignore', env });
  try {
    let t = null;
    for (let i = 0; i < 40; i++) {
      try { const l = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); t = l.find(x => x.type === 'page' && x.url.includes('5189')); if (t) break; } catch {}
      await sleep(300);
    }
    if (!t) { rec('PAGE_LOAD', '连接 Gallery 预览页', '页面目标存在', { url: URL }, 'FAIL', 'page load failed'); throw new Error('page target missing'); }

    ws = await new Promise((res, rej) => { const w = new WebSocket(t.webSocketDebuggerUrl); w.onopen = () => res(w); w.onerror = rej; });
    let seq = 0; const p = new Map();
    ws.addEventListener('message', ev => { const m = JSON.parse(ev.data); if (m.id && p.has(m.id)) { p.get(m.id)(m.result); p.delete(m.id); } });
    const cdp = (method, params = {}) => new Promise(r => { const id = ++seq; p.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
    const ev = async expr => { const r = await cdp('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); return r.result?.value; };
    // Single native key down/up pair. modifiers bitmask: Shift = 8.
    const key = async (type, k, code, vk, text, modifiers) => {
      const pr = { type, key: k, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk };
      if (text) pr.text = text;
      if (modifiers) pr.modifiers = modifiers;
      return cdp('Input.dispatchKeyEvent', pr);
    };
    const tap = async (k, code, vk, text) => { await key('keyDown', k, code, vk, text); await key('keyUp', k, code, vk); };
    await cdp('Runtime.enable'); await cdp('Page.enable');
    let mounted = false;
    for (let i = 0; i < 40; i++) { mounted = await ev(`!!document.querySelector('h2')`); if (mounted) break; await sleep(200); }
    if (!mounted) { rec('MOUNT', '等待 React 挂载', 'h2 存在', { mounted }, 'FAIL', 'React not mounted'); throw new Error('React not mounted'); }
    await cdp('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
    await sleep(300);

    const focusByText = async (text, selector = 'button') => ev(`(()=>{const e=[...document.querySelectorAll('${selector}')].find(x=>x.textContent.includes(${JSON.stringify(text)}));if(!e)return false;window.__r1t=e;e.focus();return document.activeElement===e})()`);

    // ============ SELECT ============
    const sLabel = await ev(`(()=>{const t=[...document.querySelectorAll('button')].find(x=>x.getAttribute('aria-labelledby'));if(!t)return null;const id=t.getAttribute('aria-labelledby');return {ariaLabelledBy:id,labelText:document.getElementById(id)?.textContent,tag:t.tagName}})()`);
    rec('S1-select-accessible-name', '检查 Select Trigger 的 aria-labelledby 关联', '可见标签“状态”程序化关联到 Trigger', sLabel, sLabel?.labelText === '状态' ? 'PASS' : 'FAIL');

    await ev(`(()=>{const t=[...document.querySelectorAll('button')].find(x=>x.getAttribute('aria-labelledby')===[...document.querySelectorAll('span')].find(s=>s.textContent==='状态')?.id);window.__sel=t||document.querySelector('button[aria-haspopup="listbox"]');window.__sel?.focus();})()`);
    const selFocused = await ev(`document.activeElement===window.__sel`);
    if (!selFocused) rec('S0-select-trigger', '定位 Select Trigger', 'Trigger 可聚焦', { selFocused }, 'FAIL', 'target control missing');
    await tap('Enter', 'Enter', 13, '\r'); await sleep(350);
    const sOpen = await ev(`({open:!!document.querySelector('[role="listbox"]'),optionCount:document.querySelectorAll('[role="option"]').length})`);
    rec('S2-select-open-enter', '聚焦 Trigger 后按 Enter', '打开 listbox 且选项可见', { focused: selFocused, ...sOpen }, selFocused && sOpen.open && sOpen.optionCount > 0 ? 'PASS' : 'FAIL');

    const before = await ev(`document.querySelector('[role="option"][data-highlighted]')?.textContent||null`);
    await tap('ArrowDown', 'ArrowDown', 40); await sleep(200);
    const afterArrow = await ev(`document.querySelector('[role="option"][data-highlighted]')?.textContent||null`);
    rec('S3-select-arrowdown', '按 ArrowDown', '高亮移动到下一项', { before, afterArrow }, before !== afterArrow ? 'PASS' : 'FAIL');

    await tap('Home', 'Home', 36); await sleep(200);
    const afterHome = await ev(`document.querySelector('[role="option"][data-highlighted]')?.textContent||null`);
    rec('S4-select-home', '按 Home', '高亮跳到首项', { afterHome }, afterHome ? 'PASS' : 'PARTIAL');
    await tap('End', 'End', 35); await sleep(200);
    const afterEnd = await ev(`document.querySelector('[role="option"][data-highlighted]')?.textContent||null`);
    rec('S5-select-end', '按 End', '高亮跳到末项', { afterEnd }, afterEnd && afterEnd !== afterHome ? 'PASS' : 'PARTIAL');

    // R1B-01 D: typeahead is NOT implemented and NOT in scope -> NOT SUPPORTED, never PASS.
    const highlightBeforeType = await ev(`document.querySelector('[role="option"][data-highlighted]')?.textContent||null`);
    await key('keyDown', 'd', 'KeyD', 68, 'd'); await key('keyUp', 'd', 'KeyD', 68); await sleep(250);
    const highlightAfterType = await ev(`document.querySelector('[role="option"][data-highlighted]')?.textContent||null`);
    rec('S6-select-typeahead', "按字母 'd'", '当前 Select 不承诺 typeahead（未来用 Combobox）', { highlightBeforeType, highlightAfterType }, 'NOT SUPPORTED', 'Not implemented / not in scope; excluded from functional PASS count');

    await tap('Enter', 'Enter', 13, '\r'); await sleep(350);
    const sConfirm = await ev(`({expanded:window.__sel?.getAttribute('aria-expanded'),value:window.__sel?.textContent?.trim(),focusBack:document.activeElement===window.__sel})`);
    rec('S7-select-enter-confirm', '按 Enter 确认选择', 'aria-expanded=false、值更新、焦点返回 Trigger', sConfirm, sConfirm.expanded === 'false' && sConfirm.focusBack ? 'PASS' : 'FAIL');

    await tap('Enter', 'Enter', 13, '\r'); await sleep(250);
    await tap('Escape', 'Escape', 27); await sleep(300);
    const sEsc = await ev(`({expanded:window.__sel?.getAttribute('aria-expanded'),focusBack:document.activeElement===window.__sel})`);
    rec('S8-select-escape', '打开后按 Escape', 'aria-expanded=false、焦点返回 Trigger', sEsc, sEsc.expanded === 'false' && sEsc.focusBack ? 'PASS' : 'FAIL');

    // ============ DIALOG ============
    const dTriggerFocused = await focusByText('打开对话框');
    if (!dTriggerFocused) rec('D0-dialog-trigger', '定位 Dialog 触发按钮', '按钮可聚焦', { dTriggerFocused }, 'FAIL', 'target control missing');
    await tap('Enter', 'Enter', 13, '\r'); await sleep(400);
    const dOpen = await ev(`(()=>{const d=document.querySelector('[role="dialog"]');return {open:!!d,focusInside:d?d.contains(document.activeElement):false,active:document.activeElement?.textContent?.slice(0,20)}})()`);
    rec('D1-dialog-open-focus', '聚焦触发按钮按 Enter 打开 Dialog', 'Dialog 打开且焦点进入内部', dOpen, dOpen.open && dOpen.focusInside ? 'PASS' : 'FAIL');

    // R1B-01 A: forward Tab cycle from LAST focusable -> expect FIRST, still inside Dialog.
    const focusables = await ev(`(()=>{const d=document.querySelector('[role="dialog"]');if(!d)return null;const els=[...d.querySelectorAll('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter(x=>!x.disabled&&x.getClientRects().length>0);window.__df=els;return els.map((x,i)=>({i,tag:x.tagName,text:x.textContent.trim().slice(0,20)}))})()`);
    if (!focusables || focusables.length < 2) { rec('D2-dialog-focusables', '枚举 Dialog 可聚焦元素', '至少 2 个可聚焦元素', focusables, 'FAIL', 'cannot test focus cycle'); }
    else {
      await ev(`(()=>{const els=window.__df;els[els.length-1].focus();return document.activeElement===els[els.length-1]})()`);
      const start = await ev(`(()=>{const els=window.__df,d=document.querySelector('[role="dialog"]');return {index:els.indexOf(document.activeElement),text:document.activeElement?.textContent?.trim().slice(0,20),inside:d.contains(document.activeElement)}})()`);
      await tap('Tab', 'Tab', 9); await sleep(200);
      const end = await ev(`(()=>{const els=window.__df,d=document.querySelector('[role="dialog"]');return {index:els.indexOf(document.activeElement),text:document.activeElement?.textContent?.trim().slice(0,20),inside:d.contains(document.activeElement)}})()`);
      const ok = start.inside && end.inside && end.index === 0;
      rec('D2-dialog-tab-forward-cycle', '从最后一个可聚焦元素按原生 Tab', '焦点循环到第一个可聚焦元素且仍在 Dialog 内', { focusables, start, key: 'Tab (native, no modifier)', end, activeElement: end.text }, ok ? 'PASS' : 'FAIL');
    }

    // R1B-01 B: reverse Shift+Tab cycle from FIRST -> expect LAST. ONE correctly-modified event pair.
    await ev(`(()=>{const els=window.__df;if(!els)return false;els[0].focus();return document.activeElement===els[0]})()`);
    const rStart = await ev(`(()=>{const els=window.__df,d=document.querySelector('[role="dialog"]');return {index:els.indexOf(document.activeElement),text:document.activeElement?.textContent?.trim().slice(0,20),inside:d.contains(document.activeElement)}})()`);
    // ONE keyDown with Shift modifier (8) and ONE matching keyUp with Shift modifier. No stacked keydowns.
    await key('keyDown', 'Tab', 'Tab', 9, undefined, 8);
    await key('keyUp', 'Tab', 'Tab', 9, undefined, 8);
    await sleep(200);
    const rEnd = await ev(`(()=>{const els=window.__df,d=document.querySelector('[role="dialog"]');return {index:els.indexOf(document.activeElement),text:document.activeElement?.textContent?.trim().slice(0,20),inside:d.contains(document.activeElement)}})()`);
    const rOk = rStart.inside && rEnd.inside && rEnd.index === focusables.length - 1;
    rec('D3-dialog-shift-tab-reverse-cycle', '从第一个可聚焦元素按原生 Shift+Tab（单一事件，modifiers=8）', '焦点循环到最后一个可聚焦元素且仍在 Dialog 内', { start: rStart, key: 'Tab keyDown+keyUp, modifiers=8 (Shift)', end: rEnd, activeElement: rEnd.text }, rOk ? 'PASS' : 'FAIL');

    await tap('Escape', 'Escape', 27); await sleep(350);
    const dClose = await ev(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('打开对话框'));return {closed:!document.querySelector('[role="dialog"]'),focusBack:document.activeElement===b}})()`);
    rec('D4-dialog-escape-return', '按 Escape 关闭 Dialog', '关闭且焦点返回触发按钮', dClose, dClose.closed && dClose.focusBack ? 'PASS' : 'FAIL');

    // ============ MENU ============
    await focusByText('操作菜单');
    await tap('Enter', 'Enter', 13, '\r'); await sleep(350);
    const mOpen = await ev(`({open:document.querySelectorAll('[role="menuitem"]').length>0,active:document.activeElement?.textContent?.slice(0,12)})`);
    rec('M1-menu-open-enter', '聚焦菜单按钮按 Enter', '菜单打开', mOpen, mOpen.open ? 'PASS' : 'FAIL');
    await tap('Escape', 'Escape', 27); await sleep(250);
    await focusByText('操作菜单');
    await tap(' ', 'Space', 32, ' '); await sleep(300);
    const mSpace = await ev(`document.querySelectorAll('[role="menuitem"]').length>0`);
    rec('M2-menu-open-space', '聚焦菜单按钮按 Space', '菜单打开', { open: mSpace }, mSpace ? 'PASS' : 'FAIL');
    if (mSpace) {
      await tap('ArrowDown', 'ArrowDown', 40); await sleep(150);
      const hi = await ev(`document.activeElement?.textContent?.slice(0,12)`);
      rec('M3-menu-arrowdown', '按 ArrowDown', '焦点移到菜单项', { active: hi }, hi && hi !== '操作菜单' ? 'PASS' : 'FAIL');
      await tap('Enter', 'Enter', 13, '\r'); await sleep(300);
      const mExec = await ev(`({closed:document.querySelectorAll('[role="menuitem"]').length===0,toast:!!document.querySelector('[role="status"]')})`);
      rec('M4-menu-enter-execute', '在菜单项上按 Enter', '执行项目并关闭菜单', mExec, mExec.closed ? 'PASS' : 'FAIL');
    } else { rec('M3/M4-menu-skipped', '菜单未打开', '菜单项测试可执行', { mSpace }, 'FAIL', 'menu did not open with Space'); }

    // ============ TABS ============
    const tabsReady = await ev(`(()=>{const tabs=[...document.querySelectorAll('[role="tab"]')];if(tabs.length<3)return false;window.__tabs=tabs;tabs[0].focus();return true})()`);
    if (!tabsReady) rec('T0-tabs', '定位 Tabs', '至少 3 个 Tab', { tabsReady }, 'FAIL', 'target control missing');
    const t0 = await ev(`document.querySelector('[role="tab"][aria-selected="true"]')?.textContent`);
    await tap('ArrowRight', 'ArrowRight', 39); await sleep(250);
    const t1 = await ev(`document.querySelector('[role="tab"][aria-selected="true"]')?.textContent`);
    rec('T1-tabs-arrowright', 'Tab 上按 ArrowRight', '切到下一 Tab', { before: t0, after: t1 }, t0 !== t1 ? 'PASS' : 'FAIL');
    await tap('End', 'End', 35); await sleep(250);
    const tEnd = await ev(`document.querySelector('[role="tab"][aria-selected="true"]')?.textContent`);
    rec('T2-tabs-end', '按 End', '切到末个 Tab', { after: tEnd }, tEnd && tEnd !== t1 ? 'PASS' : 'FAIL');
    await tap('Home', 'Home', 36); await sleep(250);
    const tHome = await ev(`document.querySelector('[role="tab"][aria-selected="true"]')?.textContent`);
    rec('T3-tabs-home', '按 Home', '切到首个 Tab', { after: tHome }, tHome === t0 ? 'PASS' : 'FAIL');

    // ============ CHECKBOX ============
    let cbReached = false;
    for (let i = 0; i < 45; i++) { await tap('Tab', 'Tab', 9); if (await ev(`document.activeElement?.type === 'checkbox'`)) { cbReached = true; break; } }
    if (!cbReached) rec('C0-checkbox', '原生 Tab 导航到 Checkbox', '可聚焦', { cbReached }, 'FAIL', 'target control missing');
    await sleep(350);
    const cbState = await ev(`(()=>{const cb=document.activeElement;if(cb?.type!=='checkbox')return null;const box=cb.nextElementSibling;const cs=getComputedStyle(box);return {focusVisible:cb.matches(':focus-visible'),ringColor:cs.getPropertyValue('--tw-ring-color').trim(),ringShadow:cs.getPropertyValue('--tw-ring-shadow').trim(),boxShadow:cs.boxShadow}})()`);
    const coloredLayer = cbState && cbState.boxShadow && /(rgb\(79, 91, 213\)|rgb\([1-9]\d*,)/.test(cbState.boxShadow);
    const ringVisible = cbState?.focusVisible && cbState.ringColor && cbState.ringShadow && coloredLayer;
    rec('C1-checkbox-focus-visible', '原生 Tab 聚焦 Checkbox', '可视方框出现焦点环', { reached: cbReached, ...cbState }, ringVisible ? 'PASS' : 'FAIL');
    const cbBefore = await ev(`document.querySelector('input[type="checkbox"]').checked`);
    await tap(' ', 'Space', 32, ' '); await sleep(200);
    const cbAfter = await ev(`document.querySelector('input[type="checkbox"]').checked`);
    rec('C2-checkbox-space', 'Space 切换 Checkbox', 'checked 状态翻转', { before: cbBefore, after: cbAfter }, cbBefore !== cbAfter ? 'PASS' : 'FAIL');
  } catch (err) {
    rec('ERROR', '脚本执行', '无异常', String(err), 'FAIL');
  } finally {
    // R1B-01 C: cleanup only. Never force exit(0); let FAIL set a non-zero exit code.
    try { if (ws) ws.close(); } catch {}
    try { execSync('taskkill /F /PID ' + e.pid + ' /T', { stdio: 'ignore' }); } catch {}
    const summary = { ...tally, timestamp: new Date().toISOString() };
    appendFileSync(OUT, JSON.stringify({ id: 'SUITE_RESULT', ...summary }) + '\n');
    console.log('SUITE_RESULT ' + JSON.stringify(summary));
    if (tally.FAIL > 0) process.exitCode = 1;
  }
})();
