/**
 * PHASE-1-R2 filesystem asset store — binary files separated from DB records.
 * R1-2: deleteAsset() worker-internal closed loop (real ref count from DB).
 * R2-1: deletion uses a transactional INTENT record (orphan_files written in the
 * SAME transaction as the DB record removal), so a failed orphan-record write
 * rolls back the DB delete and the file is never left untraceable. recoverOrphans()
 * actually deletes surviving orphan files, clears the record only on success,
 * re-checks references, and keeps records on failure for the next run.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { randomUUID, createHash } from 'node:crypto';
import type { DatabaseService } from './database';

// UUID filename with optional short extension; no dots beyond the single separator, no path segments.
const SAFE_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(\.[a-z0-9]{1,8})?$/i;

export interface AssetDeleteOutcome {
  deleted: boolean;
  refCount: number;
  reason?: 'referenced' | 'not_found' | 'db_error' | 'still_referenced_by_result';
  orphanTracked?: boolean;
}
export interface OrphanRecoveryResult {
  recovered: number;   // files actually deleted or already absent
  reReferenced: number; // records cleared because the file was re-adopted
  failed: number;       // deletions that failed (records retained for next run)
  remaining: number;    // records still in orphan_files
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
   * R2-1 transactional deletion. The orphan INTENT record and the DB record
   * deletion are one atomic transaction: if writing the intent fails, the DB
   * deletion is rolled back and the disk file is never touched (no untraceable
   * orphan). Only after commit do we attempt the physical file deletion.
   */
  deleteAsset(assetId: string): AssetDeleteOutcome {
    const db = this.svc.raw;
    const asset = db.prepare('SELECT id, fileRef FROM assets WHERE id=?').get(assetId) as { id: string; fileRef: string | null } | undefined;
    if (!asset) return { deleted: false, refCount: 0, reason: 'not_found' };
    const refCount = (db.prepare('SELECT COUNT(*) AS n FROM asset_refs WHERE assetId=?').get(assetId) as { n: number }).n;
    if (refCount > 0) return { deleted: false, refCount, reason: 'referenced' };
    const resultRefs = (db.prepare('SELECT COUNT(*) AS n FROM result_assets WHERE assetId=?').get(assetId) as { n: number }).n;
    if (resultRefs > 0) return { deleted: false, refCount: resultRefs, reason: 'still_referenced_by_result' };

    let intentWritten = false;
    try {
      db.transaction(() => {
        // 1) Write the deletion INTENT first — inside the SAME transaction.
        if (asset.fileRef) {
          db.prepare('INSERT OR REPLACE INTO orphan_files (fileRef, assetId, reason, createdAt) VALUES (?,?,?,?)')
            .run(asset.fileRef, assetId, 'pending_delete', new Date().toISOString());
          intentWritten = true;
        }
        // 2) Remove DB records. Any failure rolls back BOTH the intent and this.
        db.prepare('DELETE FROM asset_refs WHERE assetId=?').run(assetId);
        db.prepare('DELETE FROM assets WHERE id=?').run(assetId);
      })();
    } catch {
      // Transaction rolled back: DB record plus file intact; no orphan was created.
      return { deleted: false, refCount, reason: 'db_error' };
    }

    // 3) Physical delete after commit. Missing file = success (intent cleared).
    if (asset.fileRef && intentWritten) {
      try {
        const full = this.resolve(asset.fileRef);
        if (fs.existsSync(full)) fs.unlinkSync(full);
        // Deleted (or already absent): clear the intent record.
        db.prepare('DELETE FROM orphan_files WHERE fileRef=?').run(asset.fileRef);
        return { deleted: true, refCount: 0, orphanTracked: false };
      } catch {
        // Physical delete failed: intent record PERSISTS (transactionally written,
        // not a best-effort INSERT) and is retried by recoverOrphans().
        try {
          db.prepare("UPDATE orphan_files SET reason='disk_delete_failed' WHERE fileRef=?").run(asset.fileRef);
        } catch { /* intent already persisted; reason bump is cosmetic */ }
        return { deleted: true, refCount: 0, orphanTracked: true };
      }
    }
    return { deleted: true, refCount: 0 };
  }

  /**
   * R2-1 real recovery. For each tracked orphan:
   *  - re-adopted (an asset now references the same fileRef) -> clear record, keep file;
   *  - path unsafe -> keep record, skip;
   *  - file absent -> clear record;
   *  - file present -> actually unlink; clear record ONLY on success; retain on failure.
   */
  recoverOrphans(): OrphanRecoveryResult {
    const db = this.svc.raw;
    const rows = db.prepare('SELECT fileRef, assetId FROM orphan_files').all() as Array<{ fileRef: string; assetId: string | null }>;
    let recovered = 0, reReferenced = 0, failed = 0;
    for (const row of rows) {
      // 6) Never delete a file that has been re-referenced by a live asset.
      const readopted = db.prepare('SELECT 1 FROM assets WHERE fileRef=?').get(row.fileRef);
      if (readopted) {
        db.prepare('DELETE FROM orphan_files WHERE fileRef=?').run(row.fileRef);
        reReferenced++;
        continue;
      }
      // 5) Path safety via existing resolver; unsafe refs stay tracked.
      let full: string;
      try { full = this.resolve(row.fileRef); } catch { failed++; continue; }
      let present = false;
      try { present = fs.existsSync(full); } catch { failed++; continue; }
      if (!present) {
        db.prepare('DELETE FROM orphan_files WHERE fileRef=?').run(row.fileRef);
        recovered++;
        continue;
      }
      // 1-3) Actually delete; clear record only after success; keep on failure.
      try {
        fs.unlinkSync(full);
        db.prepare('DELETE FROM orphan_files WHERE fileRef=?').run(row.fileRef);
        recovered++;
      } catch {
        failed++;
      }
    }
    const remaining = (db.prepare('SELECT COUNT(*) AS n FROM orphan_files').get() as { n: number }).n;
    return { recovered, reReferenced, failed, remaining };
  }
}
