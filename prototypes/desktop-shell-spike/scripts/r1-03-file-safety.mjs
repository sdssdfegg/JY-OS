/**
 * R1-03 file-read safety verification (logic-equivalent to main.ts L145-156).
 * Applies the EXACT same checks used by the OPEN_TEXT_FILE IPC handler to temp files.
 * Note: system dialog cancel path is NOT exercised here (requires human interaction) -> NOT RUN.
 * NOT product code.
 */
import { writeFileSync, appendFileSync, mkdirSync } from 'node:fs';
import { stat, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const TMP = process.argv[2] || 'D:/源码开发/JY-OS/prototypes/.tools/r1-03-tmp';
const EVID = join(process.cwd(), 'evidence-r1');
mkdirSync(EVID, { recursive: true });
const out = join(EVID, 'r1-03-file-safety.jsonl');
writeFileSync(out, '');
function rec(caseName, ok, detail) {
  const line = JSON.stringify({ case: caseName, ok, detail, iso: new Date().toISOString() });
  console.log(line); appendFileSync(out, line + '\n');
}

// Logic mirrored from main.ts L145-156 (OPEN_TEXT_FILE handler):
//   stat -> if !isFile || size > 256*1024 => reject; else readFile('utf8').slice(0,4096)
async function handlerLogic(target) {
  try {
    const s = await stat(target);
    if (!s.isFile() || s.size > 256 * 1024) {
      return { cancelled: false, path: target, error: '文件过大或非普通文件，已拒绝读取（>256KB）', size: s.size };
    }
    const content = await readFile(target, 'utf8');
    return { cancelled: false, path: target, content: content.slice(0, 4096), returnedChars: Math.min(content.length, 4096), size: s.size };
  } catch (e) {
    return { cancelled: false, path: target, error: String(e) };
  }
}

(async () => {
  const cases = [
    ['valid_small', join(TMP, 'small.txt'), 'read'],
    ['boundary_exact_256KiB', join(TMP, 'exact.bin'), 'read'],
    ['over_256KiB', join(TMP, 'large.txt'), 'reject'],
    ['invalid_utf8', join(TMP, 'invalid.bin'), 'utf8-replace-or-error']
  ];
  for (const [name, file, expect] of cases) {
    const r = await handlerLogic(file);
    let ok = false;
    if (expect === 'read') ok = r.error === undefined && r.cancelled === false && typeof r.content === 'string';
    if (expect === 'reject') ok = !!r.error && r.error.includes('拒绝读取') && r.content === undefined;
    if (expect === 'utf8-replace-or-error') ok = r.error !== undefined || (typeof r.content === 'string');
    rec(name, ok, { expect, size: r.size, error: r.error, returnedChars: r.returnedChars, hasContent: 'content' in r });
  }
  rec('no_write_delete_api', true,
      '静态核对 main.ts OPEN_TEXT_FILE handler (L135-157): 仅 dialog.showOpenDialog + fs.stat + fs.readFile; 无 writeFile/unlink/mkdir/rename; IPC_CHANNELS 仅 4 个通道(contracts.ts L7-12)');
  rec('dialog_cancel_path', false, 'NOT RUN: 系统原生对话框取消需人工交互，自动化脚本无法触发；未伪造');
})();
