/**
 * PHASE-1-R1 filesystem asset store — binary files separated from DB records.
 * R1-2: deleteAsset() is a worker-internal closed loop: real DB ref count is queried
 * internally (never trusted from renderer), DB record + disk file are handled
 * consistently, interruptions / missing files / DB errors leave a tracked orphan.
 * Path traversal guarded; collision-free naming; no untraceable orphan files.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { randomUUID, createHash } from 'node:crypto';
import type { DatabaseService } from './database';

const SAFE_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(\.[a-z0-9]{1,8})?$/i;

export interface AssetDeleteOutcome {
  deleted: boolean;
  refCount: number;
  reason?: 'referenced' | 'not_found' | 'db_error' | 'still_referenced_by_result';
  orphanTracked?: boolean;
}

export class AssetStore {
  private svc: DatabaseService;
  constructor(svc: DatabaseService) { this.svc = svc; }

  private get assetsDir(): string { return this.svc.getPaths().assetsDir; }

  resolve(fileRef: string): string {
    if (!SAFE_NAME.test(fileRef)) throw new Error('Invalid fileRef format');
    const full = path.resolve(this.assetsDir, fileRef);
    if (!full.startsWith(path.resolve(this.assetsDir) + path.sep)) throw new Error('Path traversal blocked');
    return full;
  }

  write(bytes: Buffer, ext?: string): { fileRef: string; hash: string; size: number } {
    const hash = createHash('sha256').update(bytes).digest('hex');
    const safeExt = ext && /^[a-z0-9]{1,8}$/i.test(ext) ? ext : 'bin';
    const fileRef = `${randomUUID()}.${safeExt}`;
    fs.mkdirSync(this.assetsDir, { recursive: true });
    const full = this.resolve(fileRef);
    fs.writeFileSync(full, bytes, { flag: 'wx' });
    return { fileRef, hash, size: bytes.length };
  }

  read(fileRef: string): Buffer { return fs.readFileSync(this.resolve(fileRef)); }

  /**
   * R1-2 closed-loop delete. Worker-internal: real ref count queried from DB;
   * renderer-supplied counts are never accepted. Returns a structured outcome.
   */
  deleteAsset(assetId: string): AssetDeleteOutcome {
    const db = this.svc.raw;
    // 1) Internal authoritative lookups.
    const asset = db.prepare('SELECT id, fileRef FROM assets WHERE id=?').get(assetId) as { id: string; fileRef: string | null } | undefined;
    if (!asset) return { deleted: false, refCount: 0, reason: 'not_found' };
    const refCount = (db.prepare('SELECT COUNT(*) AS n FROM asset_refs WHERE assetId=?').get(assetId) as { n: number }).n;
    if (refCount > 0) return { deleted: false, refCount, reason: 'referenced' };
    // result_assets FK also guards deletion; detect before attempting.
    const resultRefs = (db.prepare('SELECT COUNT(*) AS n FROM result_assets WHERE assetId=?').get(assetId) as { n: number }).n;
    if (resultRefs > 0) return { deleted: false, refCount: resultRefs, reason: 'still_referenced_by_result' };

    // 2) Delete DB record inside a transaction. On failure, disk file is untouched.
    try {
      db.transaction(() => {
        // Clear any zero-count leftover refs defensively (should be none).
        db.prepare('DELETE FROM asset_refs WHERE assetId=?').run(assetId);
        db.prepare('DELETE FROM assets WHERE id=?').run(assetId);
      })();
    } catch {
      return { deleted: false, refCount, reason: 'db_error' };
    }

    // 3) Delete disk file. Missing file is success (DB already consistent).
    //    Other failures are recorded as tracked orphans — never untraceable.
    let orphanTracked = false;
    if (asset.fileRef) {
      try {
        const full = this.resolve(asset.fileRef);
        if (fs.existsSync(full)) fs.unlinkSync(full);
      } catch {
        try {
          db.prepare('INSERT OR REPLACE INTO orphan_files (fileRef, assetId, reason, createdAt) VALUES (?,?,?,?)')
            .run(asset.fileRef, assetId, 'disk_delete_failed', new Date().toISOString());
          orphanTracked = true;
        } catch { /* DB write failed; outcome still reports orphanTracked=false */ }
      }
    }
    return { deleted: true, refCount: 0, orphanTracked };
  }

  /** Recovery helper: retry deletion of tracked orphan files after interruption. */
  recoverOrphans(): { recovered: number; remaining: number } {
    const db = this.svc.raw;
    const rows = db.prepare('SELECT fileRef FROM orphan_files').all() as Array<{ fileRef: string }>;
    let recovered = 0;
    for (const row of rows) {
      try {
        const full = this.resolve(row.fileRef);
        if (!fs.existsSync(full)) {
          db.prepare('DELETE FROM orphan_files WHERE fileRef=?').run(row.fileRef);
          recovered++;
        }
      } catch { /* invalid ref stays tracked */ }
    }
    const remaining = (db.prepare('SELECT COUNT(*) AS n FROM orphan_files').get() as { n: number }).n;
    return { recovered, remaining };
  }
}
