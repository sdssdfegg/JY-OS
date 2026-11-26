/**
 * WP-01 performance measurement helper — NOT product code.
 * Measures: build artifact sizes, and provides a stopwatch for cold/warm start.
 * Usage:
 *   node scripts/measure.mjs sizes [outDir]
 *   node scripts/measure.mjs stamp <label>       (append timestamp to perf-raw.jsonl)
 */
import { readdirSync, statSync, appendFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

function walk(dir) {
  const out = [];
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const s = statSync(p);
    if (s.isDirectory()) out.push(...walk(p));
    else out.push({ path: p, bytes: s.size });
  }
  return out;
}

const [mode, arg] = process.argv.slice(2);

if (mode === 'sizes') {
  const target = resolve(arg || 'out');
  const files = walk(target);
  const total = files.reduce((a, f) => a + f.bytes, 0);
  console.log(`TARGET: ${target}`);
  for (const f of files.sort((a, b) => b.bytes - a.bytes).slice(0, 20)) {
    console.log(`${String(f.bytes).padStart(12)}  ${f.path.replace(target, '.')}`);
  }
  console.log(`TOTAL_BYTES: ${total}`);
  console.log(`TOTAL_MB: ${(total / 1024 / 1024).toFixed(2)}`);
} else if (mode === 'stamp') {
  const label = arg || 'event';
  const line = JSON.stringify({ label, iso: new Date().toISOString(), ms: Date.now() });
  appendFileSync('perf-raw.jsonl', line + '\n');
  console.log(line);
} else {
  console.error('usage: measure.mjs sizes [dir] | stamp <label>');
  process.exit(1);
}
