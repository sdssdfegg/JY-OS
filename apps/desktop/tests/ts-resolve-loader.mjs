/**
 * Test-only Node loader: resolve extensionless relative TS imports to .ts.
 * Used with `node --experimental-strip-types --import ./tests/ts-resolve-loader.mjs`.
 * NOT product code. Does not modify tsconfig/build config.
 */
import { register } from 'node:module';

register('data:text/javascript,' + encodeURIComponent(`
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('.') && !/\\.(ts|tsx|js|mjs|cjs|json)$/.test(specifier)) {
    try {
      const base = new URL(specifier, context.parentURL);
      if (existsSync(fileURLToPath(base) + '.ts')) {
        return nextResolve(specifier + '.ts', context);
      }
    } catch { /* fall through */ }
  }
  return nextResolve(specifier, context);
}
`));
