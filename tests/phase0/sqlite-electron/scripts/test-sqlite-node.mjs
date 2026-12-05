// PHASE-0 Node runtime SQLite gate. NOT product code.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const { run } = require('./sqlite-test-core.cjs');
await run('node', path.join(__dirname, '..', 'data-node'));
