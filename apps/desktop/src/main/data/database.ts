/**
 * PHASE-1 DatabaseService — initialization, migration, WAL, integrity,
 * backup/restore, lifecycle. Runs inside the single-writer Utility Process.
 * Uses better-sqlite3 13.2.0 (N-API prebuild, verified in PHASE-0).
 */
import Database from 'better-sqlite3';
import type { Database as DatabaseType } from 'better-sqlite3';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { MIGRATIONS, SCHEMA_VERSION } from './schema';

export interface DbPaths {
  userDataDir: string;
  dbPath: string;
  assetsDir: string;
  backupDir: string;
}

export function resolveDbPaths(userDataDir: string): DbPaths {
  const dataDir = path.join(userDataDir, 'jyos-data');
  return {
    userDataDir,
    dbPath: path.join(dataDir, 'jyos.sqlite'),
    assetsDir: path.join(dataDir, 'assets'),
    backupDir: path.join(dataDir, 'backups')
  };
}

export class DatabaseService {
  private db: DatabaseType | null = null;
  private paths: DbPaths;

  constructor(userDataDir: string) {
    this.paths = resolveDbPaths(userDataDir);
  }

  getPaths(): DbPaths { return this.paths; }

  open(): void {
    if (this.db) return;
    fs.mkdirSync(path.dirname(this.paths.dbPath), { recursive: true });
    fs.mkdirSync(this.paths.assetsDir, { recursive: true });
    fs.mkdirSync(this.paths.backupDir, { recursive: true });
    const db = new Database(this.paths.dbPath);
    // WAL mode (PHASE-0 verified). pragma returns array in v13.
    const mode = String(db.pragma('journal_mode = WAL')[0].journal_mode).toLowerCase();
    if (mode !== 'wal') throw new Error('WAL enable failed: ' + mode);
    db.pragma('foreign_keys = ON');
    db.pragma('busy_timeout = 5000');
    this.db = db;
    this.migrate();
  }

  private migrate(): void {
    const db = this.db!;
    db.exec('CREATE TABLE IF NOT EXISTS schema_version (version INTEGER PRIMARY KEY, appliedAt TEXT NOT NULL)');
    const current = (db.prepare('SELECT MAX(version) AS v FROM schema_version').get() as { v: number | null }).v ?? 0;
    for (const m of MIGRATIONS) {
      if (m.version <= current) continue;
      const apply = db.transaction(() => {
        db.exec(m.sql);
        db.prepare('INSERT INTO schema_version (version, appliedAt) VALUES (?, ?)').run(m.version, new Date().toISOString());
      });
      apply();
    }
    const finalVersion = (db.prepare('SELECT MAX(version) AS v FROM schema_version').get() as { v: number }).v;
    if (finalVersion !== SCHEMA_VERSION) throw new Error('Migration failed: version=' + finalVersion);
  }

  getVersion(): number {
    return (this.db!.prepare('SELECT MAX(version) AS v FROM schema_version').get() as { v: number }).v;
  }

  integrityCheck(): boolean {
    const rows = this.db!.pragma('integrity_check') as Array<{ integrity_check: string }>;
    return rows[0].integrity_check === 'ok';
  }

  /** Safe online backup using better-sqlite3 v13 async backup API (handles WAL). */
  /** R1-4: backup returns only a backup NAME; renderer never sees a file path. */
  async backup(label = 'manual'): Promise<{ backupName: string }> {
    if (!this.db) throw new Error('DB not open');
    if (!/^[a-zA-Z0-9_-]{1,32}$/.test(label)) throw new Error('Invalid backup label');
    this.db.pragma('wal_checkpoint(TRUNCATE)'); // WAL-safe
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupName = `jyos-${label}-${stamp}.sqlite`;
    await this.db.backup(path.join(this.paths.backupDir, backupName));
    return { backupName };
  }

  /** R1-4: resolve a backup NAME strictly inside backupDir (no path input). */
  private resolveBackup(backupName: string): string {
    if (!/^[a-zA-Z0-9_.-]{1,128}$/.test(backupName) || backupName.includes('..')) {
      throw new Error('Invalid backup name');
    }
    const full = path.resolve(this.paths.backupDir, backupName);
    if (!full.startsWith(path.resolve(this.paths.backupDir) + path.sep)) {
      throw new Error('Backup path outside backup directory');
    }
    if (!fs.existsSync(full)) throw new Error('Backup not found');
    return full;
  }

  /**
   * R1-4: restore with pre-checks and rollback. A failed restore NEVER silently
   * overwrites a valid database: the original is staged aside and restored on failure.
   */
  async restore(backupName: string): Promise<{ restored: boolean; version: number; integrity: boolean }> {
    const source = this.resolveBackup(backupName);
    // Pre-check backup integrity + schema version before touching the live DB.
    const probe = new Database(source, { readonly: true });
    let ok = false;
    let version = 0;
    try {
      ok = (probe.pragma('integrity_check') as Array<{ integrity_check: string }>)[0].integrity_check === 'ok';
      version = (probe.prepare('SELECT MAX(version) AS v FROM schema_version').get() as { v: number }).v;
    } finally { probe.close(); }
    if (!ok) throw new Error('Backup integrity check failed; restore aborted');
    if (version < 1) throw new Error('Backup schema version invalid; restore aborted');

    const dbPath = this.paths.dbPath;
    const staging = path.join(this.paths.backupDir, `.restore-staging-${Date.now()}.sqlite`);
    // R2-2: create the rollback copy with SQLite's online backup API, NOT by
    // copying the main file while the DB is open with an uncheckpointed WAL.
    // The backup API produces a consistent snapshot including committed WAL data.
    if (!this.db) this.open();
    await this.db!.backup(staging); // includes committed WAL pages
    const stagingProbe = new Database(staging, { readonly: true });
    let stagingOk = false;
    try {
      stagingOk = (stagingProbe.pragma('integrity_check') as Array<{ integrity_check: string }>)[0].integrity_check === 'ok';
    } finally { stagingProbe.close(); }
    if (!stagingOk) {
      this.trackStaging(staging); // unique rollback copy could not be verified: track it
      throw new Error('Rollback snapshot integrity check failed; restore aborted');
    }
    try {
      this.close(); // checkpoint + close (now main file + WAL fully flushed)
      for (const suffix of ['', '-wal', '-shm']) {
        const f = dbPath + suffix;
        if (fs.existsSync(f)) fs.unlinkSync(f);
      }
      fs.copyFileSync(source, dbPath);
      this.open();
      const finalVersion = this.getVersion();
      const integrity = this.integrityCheck();
      if (!integrity || finalVersion !== version) throw new Error('Restored DB failed version/integrity check');
      // Success: clean staging; failure to clean is tracked, never silently dropped.
      this.cleanStaging(staging);
      return { restored: true, version: finalVersion, integrity };
    } catch (e) {
      // Rollback from the SQLite-generated snapshot (contains latest committed data).
      try {
        this.close();
        for (const suffix of ['', '-wal', '-shm']) {
          const f = dbPath + suffix;
          if (fs.existsSync(f)) fs.unlinkSync(f);
        }
        fs.copyFileSync(staging, dbPath);
        this.open();
        // Verify the original DB and its latest data are intact after rollback.
        if (!this.integrityCheck()) throw new Error('Rollback integrity check failed');
      } catch (rollbackError) {
        // The staging file is the ONLY rollback copy — never delete it silently.
        this.trackStaging(staging);
        throw rollbackError;
      }
      this.cleanStaging(staging);
      throw e;
    }
  }

  /** Clean a staging file; if unlink fails, leave a TRACKABLE record (never silent). */
  private cleanStaging(staging: string): void {
    if (!fs.existsSync(staging)) return;
    try { fs.unlinkSync(staging); }
    catch {
      // Keep a durable, discoverable record — the staging file is the only rollback copy.
      try {
        if (!this.db) this.open();
        this.db!.prepare('INSERT OR REPLACE INTO restore_staging (filePath, reason, createdAt) VALUES (?,?,?)')
          .run(staging, 'cleanup_failed', new Date().toISOString());
      } catch { /* last resort: file remains on disk, path is deterministic (.restore-staging-*) */ }
    }
  }

  /** Track a staging file that must be retained (integrity failure / rollback failure). */
  private trackStaging(staging: string): void {
    try {
      if (!this.db) this.open();
      this.db!.prepare('INSERT OR REPLACE INTO restore_staging (filePath, reason, createdAt) VALUES (?,?,?)')
        .run(staging, 'retained_for_recovery', new Date().toISOString());
    } catch { /* deterministic filename still discoverable in backupDir */ }
  }

  close(): void {
    if (this.db) {
      try { this.db.pragma('wal_checkpoint(TRUNCATE)'); } catch { /* ignore */ }
      this.db.close();
      this.db = null;
    }
  }

  /** Execute a repository operation within a transaction. */
  transaction<T>(fn: () => T): T {
    if (!this.db) throw new Error('DB not open');
    return this.db.transaction(fn)() as T;
  }

  get raw(): DatabaseType {
    if (!this.db) throw new Error('DB not open');
    return this.db;
  }
}
