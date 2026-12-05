/**
 * PHASE-1 filesystem asset store base — binary files separated from DB records.
 * Path traversal guarded; collision-free naming via UUID; delete is reference-count aware.
 * No asset library UI / thumbnail / full asset management in this phase.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { randomUUID, createHash } from 'node:crypto';
import type { DatabaseService } from './database';

// UUID filename with optional short extension; no dots beyond the single separator, no path segments.
const SAFE_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(\.[a-z0-9]{1,8})?$/i;

export class AssetStore {
  private svc: DatabaseService;
  constructor(svc: DatabaseService) { this.svc = svc; }

  private get assetsDir(): string { return this.svc.getPaths().assetsDir; }

  /** Resolve a stored fileRef to an absolute path inside assetsDir only. */
  resolve(fileRef: string): string {
    if (!SAFE_NAME.test(fileRef)) throw new Error('Invalid fileRef format');
    const full = path.resolve(this.assetsDir, fileRef);
    if (!full.startsWith(path.resolve(this.assetsDir) + path.sep)) throw new Error('Path traversal blocked');
    return full;
  }

  /** Write bytes; returns collision-free fileRef (relative name) + sha256. */
  write(bytes: Buffer, ext?: string): { fileRef: string; hash: string; size: number } {
    const hash = createHash('sha256').update(bytes).digest('hex');
    const safeExt = ext && /^[a-z0-9]{1,8}$/i.test(ext) ? ext : 'bin';
    const fileRef = `${randomUUID()}.${safeExt}`;
    fs.mkdirSync(this.assetsDir, { recursive: true });
    const full = this.resolve(fileRef);
    fs.writeFileSync(full, bytes, { flag: 'wx' }); // wx: fail on collision
    return { fileRef, hash, size: bytes.length };
  }

  read(fileRef: string): Buffer {
    return fs.readFileSync(this.resolve(fileRef));
  }

  /** Safe delete: blocked if DB reference count > 0. Returns true if deleted. */
  safeDelete(fileRef: string, assetId: string, refCount: number): boolean {
    if (refCount > 0) return false;
    const full = this.resolve(fileRef);
    if (fs.existsSync(full)) fs.unlinkSync(full);
    return true;
  }
}
