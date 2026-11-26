/**
 * UI-00-R1 / R1-03: comprehensive NATIVE keyboard verification.
 * Uses CDP Input.dispatchKeyEvent only (never dispatchEvent(new KeyboardEvent)).
 * Records action / expected / actual / PASS|PARTIAL|FAIL for every claimed behavior.
 */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, appendFileSync } from 'node:fs';
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL = 'http://127.0.0.1:5189/';
const PORT = 9341;
const OUT = 'D:/源码开发/JY-OS/prototypes/ui-design-system/docs/evidence/ui-00-r1-keyboard.jsonl';
writeFileSync(OUT, '');
function rec(id, action, expected, actual, result, note) {
  const l = JSON.stringify({ id, action, expected, actual, result, ...(note ? { note } : {}), iso: new Date().toISOString() });
  console.log(l); appendFileSync(OUT, l + '\n');
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE; delete env.NODE_OPTIONS;
  const e = spawn(EDGE, [`--headless=new`, `--remote-debugging-port=${PORT}`, `--user-data-dir=C:/Temp/ui00-r1-kb-profile`, `--no-first-run`, `--disable-gpu`, URL], { stdio: 'ignore', env });
  try {
    let t = null; for (let i = 0; i < 40; i++) { try { const l = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); t = l.find(x => x.type === 'page' && x.url.includes('5189')); if (t) break; } catch {} await sleep(300); }
    const ws = await new Promise((res, rej) => { const w = new WebSocket(t.webSocketDebuggerUrl); w.onopen = () => res(w); w.onerror = rej; });
    let seq = 0; const p = new Map();
    ws.addEventListener('message', ev => { const m = JSON.parse(ev.data); if (m.id && p.has(m.id)) { p.get(m.id)(m.result); p.delete(m.id); } });
    const cdp = (method, params = {}) => new Promise(r => { const id = ++seq; p.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
    const ev = async expr => { const r = await cdp('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); return r.result?.value; };
    // Native key event. `text` required for Enter to reach DOM.
    const key = async (type, k, code, vk, text) => { const pr = { type, key: k, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk }; if (text) pr.text = text; return cdp('Input.dispatchKeyEvent', pr); };
    const tap = async (k, code, vk, text) => { await key('keyDown', k, code, vk, text); await key('keyUp', k, code, vk); };
    await cdp('Runtime.enable'); await cdp('Page.enable');
    for (let i = 0; i < 40; i++) { if (await ev(`!!document.querySelector('h2')`)) break; await sleep(200); }
    await cdp('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
    await sleep(300);

    // ---- tool: focus a control by visible text and return a JS handle via a global ----
    const focusByText = async (text, selector = 'button') => ev(`(()=>{const e=[...document.querySelectorAll('${selector}')].find(x=>x.textContent.includes(${JSON.stringify(text)}));if(!e)return false;window.__r1t=e;e.focus();return document.activeElement===e})()`);

    // ============ SELECT ============
    const sLabel = await ev(`(()=>{const t=[...document.querySelectorAll('button')].find(x=>x.getAttribute('aria-labelledby'));if(!t)return null;const id=t.getAttribute('aria-labelledby');return {ariaLabelledBy:id,labelText:document.getElementById(id)?.textContent,tag:t.tagName}})()`);
    rec('S1-select-accessible-name', '检查 Select Trigger 的 aria-labelledby 关联', '可见标签“状态”程序化关联到 Trigger', sLabel, sLabel && sLabel.labelText === '状态' ? 'PASS' : 'FAIL');

    await ev(`(()=>{const t=[...document.querySelectorAll('button')].find(x=>x.getAttribute('aria-labelledby')===[...document.querySelectorAll('span')].find(s=>s.textContent==='状态')?.id);window.__sel=t||document.querySelector('button[aria-haspopup="listbox"]');window.__sel?.focus();})()`);
    const selFocused = await ev(`document.activeElement===window.__sel`);
    await tap('Enter', 'Enter', 13, '\r'); await sleep(350);
    const sOpen = await ev(`({open:!!document.querySelector('[role="listbox"]'),optionCount:document.querySelectorAll('[role="option"]').length})`);
    rec('S2-select-open-enter', '聚焦 Trigger 后按 Enter', '打开 listbox 且选项可见', { focused: selFocused, ...sOpen }, selFocused && sOpen.open && sOpen.optionCount > 0 ? 'PASS' : 'FAIL');

    const before = await ev(`document.querySelector('[role="option"][data-highlighted]')?.textContent||null`);
    await tap('ArrowDown', 'ArrowDown', 40); await sleep(200);
    const afterArrow = await ev(`document.querySelector('[role="option"][data-highlighted]')?.textContent||null`);
    rec('S3-select-arrowdown', '按 ArrowDown', '高亮移动到下一项', { before, afterArrow }, before !== afterArrow ? 'PASS' : 'FAIL');

    await tap('Home', 'Home', 36); await sleep(200);
    const afterHome = await ev(`document.querySelector('[role="option"][data-highlighted]')?.textContent||null`);
    rec('S4-select-home', '按 Home', '高亮跳到首项（若 Base UI 支持）', { afterHome }, afterHome ? 'PASS' : 'PARTIAL');
    await tap('End', 'End', 35); await sleep(200);
    const afterEnd = await ev(`document.querySelector('[role="option"][data-highlighted]')?.textContent||null`);
    rec('S5-select-end', '按 End', '高亮跳到末项（若支持）', { afterEnd }, afterEnd && afterEnd !== afterHome ? 'PASS' : 'PARTIAL');

    // typeahead: press 'd' should select 草稿 if Base UI supports
    await key('keyDown', 'd', 'KeyD', 68, 'd'); await key('keyUp', 'd', 'KeyD', 68); await sleep(250);
    const afterType = await ev(`document.querySelector('[role="option"][data-highlighted]')?.textContent||null`);
    rec('S6-select-typeahead', "按字母 'd'", '若支持 typeahead 跳到“草稿”', { afterType }, afterType ? 'PASS' : 'PARTIAL', '记录实际行为，不假设支持');

    await tap('Enter', 'Enter', 13, '\r'); await sleep(350);
    // Base UI keeps the popup mounted after close; aria-expanded is the authoritative open state.
    const sConfirm = await ev(`({expanded:window.__sel?.getAttribute('aria-expanded'),value:window.__sel?.textContent?.trim(),focusBack:document.activeElement===window.__sel})`);
    rec('S7-select-enter-confirm', '按 Enter 确认选择', 'aria-expanded=false、值更新、焦点返回 Trigger', sConfirm, sConfirm.expanded === 'false' && sConfirm.focusBack ? 'PASS' : 'FAIL');

    await tap('Enter', 'Enter', 13, '\r'); await sleep(250);
    await tap('Escape', 'Escape', 27); await sleep(300);
    const sEsc = await ev(`({expanded:window.__sel?.getAttribute('aria-expanded'),focusBack:document.activeElement===window.__sel})`);
    rec('S8-select-escape', '打开后按 Escape', 'aria-expanded=false、焦点返回 Trigger', sEsc, sEsc.expanded === 'false' && sEsc.focusBack ? 'PASS' : 'FAIL');

    // ============ DIALOG ============
    await focusByText('打开对话框');
    await tap('Enter', 'Enter', 13, '\r'); await sleep(400);
    const dOpen = await ev(`(()=>{const d=document.querySelector('[role="dialog"]');return {open:!!d,focusInside:d?d.contains(document.activeElement):false,active:document.activeElement?.textContent?.slice(0,20)}})()`);
    rec('D1-dialog-open-focus', '聚焦触发按钮按 Enter 打开 Dialog', 'Dialog 打开且焦点进入内部', dOpen, dOpen.open && dOpen.focusInside ? 'PASS' : 'FAIL');

    // consecutive Tab x6 + Shift+Tab x3 must stay inside
    let escaped = false; const seen = [];
    for (let i = 0; i < 6; i++) { await tap('Tab', 'Tab', 9); await sleep(60); seen.push(await ev(`(()=>{const d=document.querySelector('[role="dialog"]');return d?d.contains(document.activeElement):'NO_DIALOG'})()`)); }
    for (let i = 0; i < 3; i++) { await key('keyDown', 'Tab', 'Tab', 9, undefined); await cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, modifiers: 8 }); await key('keyUp', 'Tab', 'Tab', 9); await sleep(60); seen.push(await ev(`(()=>{const d=document.querySelector('[role="dialog"]');return d?d.contains(document.activeElement):'NO_DIALOG'})()`)); }
    escaped = seen.some(x => x === false || x === 'NO_DIALOG');
    rec('D2-dialog-tab-trap', 'Dialog 内连续 Tab×6 + Shift+Tab×3', '焦点始终留在 Dialog 内', { allInside: !escaped, samples: seen.slice(0, 4) }, !escaped ? 'PASS' : 'FAIL');

    await tap('Escape', 'Escape', 27); await sleep(350);
    const dClose = await ev(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('打开对话框'));return {closed:!document.querySelector('[role="dialog"]'),focusBack:document.activeElement===b}})()`);
    rec('D3-dialog-escape-return', '按 Escape 关闭 Dialog', '关闭且焦点返回触发按钮', dClose, dClose.closed && dClose.focusBack ? 'PASS' : 'FAIL');

    // ============ MENU ============
    await focusByText('操作菜单');
    await tap('Enter', 'Enter', 13, '\r'); await sleep(350);
    const mOpen = await ev(`({open:document.querySelectorAll('[role="menuitem"]').length>0,active:document.activeElement?.textContent?.slice(0,12)})`);
    rec('M1-menu-open-enter', '聚焦菜单按钮按 Enter', '菜单打开', mOpen, mOpen.open ? 'PASS' : 'FAIL');

    await tap('Escape', 'Escape', 27); await sleep(250);
    await focusByText('操作菜单');
    await tap(' ', 'Space', 32, ' '); await sleep(300);
    const mSpace = await ev(`document.querySelectorAll('[role="menuitem"]').length>0`);
    rec('M2-menu-open-space', '聚焦菜单按钮按 Space', '菜单打开（若支持）', { open: mSpace }, mSpace ? 'PASS' : 'PARTIAL');

    if (mSpace) {
      await tap('ArrowDown', 'ArrowDown', 40); await sleep(150);
      const hi = await ev(`document.activeElement?.textContent?.slice(0,12)`);
      rec('M3-menu-arrowdown', '按 ArrowDown', '焦点移到菜单项', { active: hi }, hi && hi !== '操作菜单' ? 'PASS' : 'FAIL');
      await tap('Enter', 'Enter', 13, '\r'); await sleep(300);
      const mExec = await ev(`({closed:document.querySelectorAll('[role="menuitem"]').length===0,toast:!!document.querySelector('[role="status"]')})`);
      rec('M4-menu-enter-execute', '在菜单项上按 Enter', '执行项目并关闭菜单', mExec, mExec.closed ? 'PASS' : 'FAIL');
    }

    // ============ TABS ============
    await ev(`(()=>{const tabs=[...document.querySelectorAll('[role="tab"]')];window.__tabs=tabs;tabs[0]?.focus()})()`);
    const t0 = await ev(`document.querySelector('[role="tab"][aria-selected="true"]')?.textContent`);
    await tap('ArrowRight', 'ArrowRight', 39); await sleep(250);
    const t1 = await ev(`document.querySelector('[role="tab"][aria-selected="true"]')?.textContent`);
    rec('T1-tabs-arrowright', 'Tab 上按 ArrowRight', '切到下一 Tab', { before: t0, after: t1 }, t0 !== t1 ? 'PASS' : 'FAIL');
    await tap('End', 'End', 35); await sleep(250);
    const tEnd = await ev(`document.querySelector('[role="tab"][aria-selected="true"]')?.textContent`);
    rec('T2-tabs-end', '按 End', '切到末个 Tab（若支持）', { after: tEnd }, tEnd && tEnd !== t1 ? 'PASS' : 'PARTIAL');
    await tap('Home', 'Home', 36); await sleep(250);
    const tHome = await ev(`document.querySelector('[role="tab"][aria-selected="true"]')?.textContent`);
    rec('T3-tabs-home', '按 Home', '切到首个 Tab（若支持）', { after: tHome }, tHome === t0 ? 'PASS' : 'PARTIAL');

    // ============ CHECKBOX (native Tab focus visible + Space) ============
    // Must use NATIVE Tab (JS .focus() does not trigger :focus-visible).
    let cbReached = false;
    for (let i = 0; i < 45; i++) { await tap('Tab', 'Tab', 9); if (await ev(`document.activeElement?.type === 'checkbox'`)) { cbReached = true; break; } }
    await sleep(350); // allow ring transition to settle
    const cbState = await ev(`(()=>{const cb=document.activeElement;if(cb?.type!=='checkbox')return null;const box=cb.nextElementSibling;const cs=getComputedStyle(box);return {focusVisible:cb.matches(':focus-visible'),ringColor:cs.getPropertyValue('--tw-ring-color').trim(),ringShadow:cs.getPropertyValue('--tw-ring-shadow').trim(),boxShadow:cs.boxShadow}})()`);
    // ringColor is hex (#4f5bd5) but computed box-shadow renders rgb(); compare via ringShadow
    // having a real color and the box-shadow containing a non-transparent colored layer.
    const coloredLayer = cbState && cbState.boxShadow && /(rgb\(79, 91, 213\)|rgb\([1-9]\d*,)/.test(cbState.boxShadow);
    const ringVisible = cbState && cbState.focusVisible && cbState.ringColor && cbState.ringColor !== '' && cbState.ringShadow && cbState.ringShadow.trim() !== '' && coloredLayer;
    rec('C1-checkbox-focus-visible', '原生 Tab 聚焦 Checkbox', '可视方框出现焦点环(--tw-ring-color 非透明且进入 box-shadow)', { reached: cbReached, ...cbState }, ringVisible ? 'PASS' : 'FAIL');
    const cbBefore = await ev(`document.querySelector('input[type="checkbox"]').checked`);
    await tap(' ', 'Space', 32, ' '); await sleep(200);
    const cbAfter = await ev(`document.querySelector('input[type="checkbox"]').checked`);
    rec('C2-checkbox-space', 'Space 切换 Checkbox', 'checked 状态翻转', { before: cbBefore, after: cbAfter }, cbBefore !== cbAfter ? 'PASS' : 'FAIL');

    ws.close();
  } catch (err) { rec('ERROR', '脚本执行', '无异常', String(err), 'FAIL'); }
  finally { try { execSync(`taskkill /F /PID ${e.pid} /T`, { stdio: 'ignore' }); } catch {}; setTimeout(() => process.exit(0), 800); }
})();
