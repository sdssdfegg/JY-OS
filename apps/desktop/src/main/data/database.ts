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
  async backup(label = 'manual'): Promise<string> {
    if (!this.db) throw new Error('DB not open');
    // Checkpoint WAL first so the main file is consistent, then use online backup.
    this.db.pragma('wal_checkpoint(TRUNCATE)');
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const file = path.join(this.paths.backupDir, `jyos-${label}-${stamp}.sqlite`);
    await this.db.backup(file);
    return file;
  }

  /** Restore: verify backup integrity before replacing, then reopen. */
  async restore(backupPath: string): Promise<void> {
    if (!path.resolve(backupPath).startsWith(path.resolve(this.paths.backupDir) + path.sep)) {
      throw new Error('Restore source outside backup directory');
    }
    if (!fs.existsSync(backupPath)) throw new Error('Backup not found');
    const probe = new Database(backupPath, { readonly: true });
    const ok = (probe.pragma('integrity_check') as Array<{ integrity_check: string }>)[0].integrity_check === 'ok';
    probe.close();
    if (!ok) throw new Error('Backup integrity check failed; restore aborted');
    // Close current DB including -wal/-shm, then replace main file.
    this.close();
    for (const suffix of ['', '-wal', '-shm']) {
      const f = this.paths.dbPath + suffix;
      if (fs.existsSync(f)) fs.unlinkSync(f);
    }
    fs.copyFileSync(backupPath, this.paths.dbPath);
    this.open();
    if (!this.integrityCheck()) throw new Error('Restored DB integrity check failed');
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
