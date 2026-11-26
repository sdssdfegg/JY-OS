/**
 * UI-00-R1 / R1-01: WCAG contrast audit for JY-OS design tokens.
 * Parses tokens.css (:root + .dark), resolves var() references, computes contrast for
 * every actually-used text/background combination, and FAILS (exit 1) if any
 * normal-text combination is below AA 4.5:1. No external dependencies.
 */
import { readFileSync } from 'node:fs';
import { dirname, resolve as pathResolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// R1B-03: derive path from this script's location (portable; no hard-coded drive/root).
// Supported invocation (either CWD works):
//   prototype dir: node scripts/audit-contrast.mjs
//   repo root:     node prototypes/ui-design-system/scripts/audit-contrast.mjs
const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const PROTOTYPE_DIR = pathResolve(SCRIPT_DIR, '..');
const CSS = pathResolve(PROTOTYPE_DIR, 'src/styles/tokens.css');
const css = readFileSync(CSS, 'utf8');

function parseBlock(selector) {
  const re = new RegExp(`${selector}\\s*\\{([^}]*)\\}`, 'm');
  const m = css.match(re);
  if (!m) throw new Error(`block not found: ${selector}`);
  const vars = {};
  for (const line of m[1].split('\n')) {
    const x = line.match(/(--jy-[\w-]+)\s*:\s*([^;]+);/);
    if (x) vars[x[1]] = x[2].trim();
  }
  return vars;
}
function resolve(vars, name, seen = new Set()) {
  let v = vars[name];
  if (v === undefined) return null;
  while (/^var\(--jy-[\w-]+\)$/.test(v)) {
    const ref = v.match(/^var\((--jy-[\w-]+)\)$/)[1];
    if (seen.has(ref)) throw new Error(`cyclic var ${name}`);
    seen.add(ref);
    v = vars[ref];
    if (v === undefined) return null;
  }
  return v;
}
function toRgb(hex) {
  const m = hex.match(/^#([0-9a-f]{6})$/i);
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function lum(hex) {
  const rgb = toRgb(hex);
  if (!rgb) throw new Error(`not a hex color: ${hex}`);
  const [r, g, b] = rgb.map(c => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(fg, bg) {
  const a = lum(fg), b = lum(bg);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const light = parseBlock(':root');
const dark = parseBlock('.dark');

// [foreground token, background token, usage, threshold, exception]
// threshold: 4.5 normal text; 3.0 large text (>=18.66px bold or >=24px) — explicitly labelled.
// exception: 'disabled' -> WCAG 1.4.3 exception for inactive UI components (recorded, not silently passed).
const COMBOS = [
  // body / secondary text on all surfaces
  ['text', 'surface', '正文 14px'], ['text', 'surface-2', '正文 on 次级表面'], ['text', 'surface-3', '正文 on 三级表面'], ['text', 'bg', '正文 on 页面背景'],
  ['text-secondary', 'surface', '次要文本'], ['text-secondary', 'surface-2', '次要文本 on 次级表面'], ['text-secondary', 'surface-3', '次要文本 on 三级表面'], ['text-secondary', 'bg', '次要文本 on 页面背景'],
  ['text-muted', 'surface', '辅助文本 12px'], ['text-muted', 'surface-2', '辅助文本 on 次级表面'], ['text-muted', 'surface-3', '辅助文本 on 三级表面'], ['text-muted', 'bg', '辅助文本 on 页面背景'],
  // WCAG 1.4.3 explicitly exempts INACTIVE components. These are EXEMPT (recorded, not counted as failures).
  // NOTE: text-muted is NOT disabled — it is ordinary auxiliary text and must meet AA (see above).
  ['text-disabled', 'surface', '禁用文本(非活动组件，WCAG豁免)', 4.5, 'disabled'], ['text-disabled', 'surface-2', '禁用文本 on 次级表面(豁免)', 4.5, 'disabled'],
  // on brand
  ['text-on-brand', 'brand-500', '主按钮文字'], ['text-on-brand', 'brand-600', '主按钮 Hover 文字'],
  // selection
  ['selected-text', 'selected-bg', '选中态文字'],
  // badge / status TEXT foregrounds (R1-01: separate -text tokens, not graphic colors)
  ['brand-600', 'brand-50', 'Badge 品牌文字 (brand-600 on brand-50)'],
  ['success-text', 'surface', '成功文本'], ['success-text', 'surface-2', 'Badge/Toast 成功文字'],
  ['warning-text', 'surface', '警告文本'], ['warning-text', 'surface-2', 'Badge/Toast 警告文字'],
  ['danger-text', 'surface', '错误文本'], ['danger-text', 'surface-2', 'Badge/Toast 错误文字'],
  ['info-text', 'surface', '信息文本'], ['info-text', 'surface-2', 'Badge/Toast 信息文字'],
  // danger button foreground (token-driven, theme-aware)
  ['danger-foreground', 'danger', '危险按钮文字']
];

let failures = 0;
const stats = {};
function audit(themeName, vars) {
  console.log(`\n=== ${themeName} ===`);
  console.log('theme | fg token | bg token | fg | bg | ratio | target | result | usage');
  const s = { total: 0, pass: 0, exempt: 0, fail: 0, missing: 0 };
  for (const [fgT, bgT, usage, targetOverride, exception] of COMBOS) {
    const fgName = `--jy-${fgT}`, bgName = `--jy-${bgT}`;
    const fgHex = resolve(vars, fgName), bgHex = resolve(vars, bgName);
    s.total++;
    if (!fgHex || !toRgb(fgHex) || !bgHex || !toRgb(bgHex)) {
      console.log(`${themeName} | ${fgName} | ${bgName} | - | - | - | - | MISSING | ${usage}`);
      s.missing++; failures++; continue;
    }
    const target = targetOverride ?? 4.5;
    const r = ratio(fgHex, bgHex);
    const ok = r >= target;
    let result, countsAsFailure;
    if (ok) { result = 'PASS'; countsAsFailure = false; }
    else if (exception === 'disabled') { result = 'EXEMPT(disabled)'; countsAsFailure = false; }
    else { result = 'FAIL'; countsAsFailure = true; }
    if (countsAsFailure) { s.fail++; failures++; }
    else if (ok) s.pass++;
    else s.exempt++;
    console.log(`${themeName} | ${fgName} | ${bgName} | ${fgHex} | ${bgHex} | ${r.toFixed(2)} | ${target} | ${result} | ${usage}`);
  }
  stats[themeName] = s;
  console.log(`${themeName} SUMMARY: total=${s.total} pass=${s.pass} exempt=${s.exempt} fail=${s.fail} missing=${s.missing}`);
}
audit('light', light);
audit('dark', dark);

const total = Object.values(stats).reduce((a, s) => ({ total: a.total + s.total, pass: a.pass + s.pass, exempt: a.exempt + s.exempt, fail: a.fail + s.fail, missing: a.missing + s.missing }), { total: 0, pass: 0, exempt: 0, fail: 0, missing: 0 });
console.log(`\nTOTAL: ${total.total} groups | ${total.pass} PASS | ${total.exempt} EXEMPT | ${total.fail} FAIL | ${total.missing} MISSING`);
console.log(`TOTAL FAILURES: ${failures}`);
process.exit(failures > 0 ? 1 : 0);
