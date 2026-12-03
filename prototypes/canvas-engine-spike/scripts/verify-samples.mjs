/**
 * Independent integrity audit for UI-04-TECH-R2 performance samples.
 * Re-computes totals from raw JSON only — does NOT trust any runner summary.
 * Requires: 36 combinations (3 engines x 4 scenes x 3 sizes) x 30 independent samples = 1080.
 */
import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const dir = resolve(root, 'artifacts/performance-samples');
const ENGINES = ['xyflow', 'pixi', 'hybrid'];
const SCENES = ['free', 'relationship', 'media-dense', 'mixed'];
const SIZES = [100, 500, 1000];
const REQUIRED = [
  'sampleRunId', 'repetition', 'engine', 'scene', 'nodeCount', 'seed', 'fixtureHash',
  'startedAt', 'endedAt', 'frameIntervalsMs', 'interactionNextFrameMs',
  'frameP50Ms', 'frameP95Ms', 'longFrameCountOver33_3ms'
];
const files = (await readdir(dir).catch(() => [])).filter((f) => f.endsWith('.json'));
const expected = new Set(ENGINES.flatMap((e) => SCENES.flatMap((s) => SIZES.map((n) => `${e}-${s}-${n}.json`))));
const seen = new Map();
const errors = [];
let total = 0;
for (const file of files) {
  if (!expected.has(file)) { errors.push('unexpected file: ' + file); continue; }
  const value = JSON.parse(await readFile(resolve(dir, file), 'utf8'));
  const samples = value.samples ?? [];
  seen.set(file, samples.length);
  total += samples.length;
  if (samples.length !== 30) errors.push(`${file}: ${samples.length} samples (expected 30)`);
  for (const [i, s] of samples.entries()) {
    const missing = REQUIRED.filter((k) => s[k] === undefined || s[k] === null || s[k] === '');
    if (missing.length) errors.push(`${file}[${i}]: missing ${missing.join(',')}`);
    if (!Array.isArray(s.frameIntervalsMs) || s.frameIntervalsMs.length === 0) errors.push(`${file}[${i}]: no frame observations`);
    if (!Array.isArray(s.interactionNextFrameMs) || s.interactionNextFrameMs.length === 0) errors.push(`${file}[${i}]: no interaction observations`);
    if (s.sampleRunId !== `${s.engine}-${s.scene}-${s.nodeCount}-${String(s.repetition).padStart(2, '0')}`) errors.push(`${file}[${i}]: sampleRunId mismatch`);
  }
}
for (const key of expected) if (!seen.has(key)) errors.push('missing combination: ' + key);
const report = {
  suite: 'UI-04-TECH-R2-SAMPLE-AUDIT',
  generatedAt: new Date().toISOString(),
  files: files.length,
  combinations: seen.size,
  samples: total,
  expectedCombinations: expected.size,
  expectedSamples: 1080,
  errors,
  status: errors.length === 0 && seen.size === 36 && total === 1080 ? 'PASS' : 'FAIL'
};
console.log(JSON.stringify(report, null, 2));
process.exitCode = report.status === 'PASS' ? 0 : 1;
