/**
 * PHASE-1 main-process client for the single-writer Utility Process.
 * All DB work goes through this controlled message channel. No renderer access.
 */
import { utilityProcess, type UtilityProcess } from 'electron';
import * as path from 'node:path';
import { randomUUID } from 'node:crypto';

interface Pending { resolve: (v: unknown) => void; reject: (e: Error) => void; timer: NodeJS.Timeout }
interface WorkerMsg { id?: string; type?: string; ok?: boolean; result?: unknown; error?: string }

export class DbWorkerClient {
  private child: UtilityProcess | null = null;
  private pending = new Map<string, Pending>();
  private started = false;
  private restartCount = 0;

  private workerEntry: string;
  private userDataDir: string;
  constructor(workerEntry: string, userDataDir: string) { this.workerEntry = workerEntry; this.userDataDir = userDataDir; }

  start(): void {
    if (this.started) return;
    this.spawn();
    this.started = true;
  }

  private spawn(): void {
    this.child = utilityProcess.fork(this.workerEntry, [], {
      cwd: path.dirname(this.workerEntry),
      env: { ...process.env, JYOS_USER_DATA: this.userDataDir }
    });
    this.child.on('message', (raw: unknown) => {
      const msg = raw as WorkerMsg;
      if (msg.type && !msg.id) return; // log/ready event
      if (!msg.id) return;
      const p = this.pending.get(msg.id);
      if (!p) return;
      clearTimeout(p.timer);
      this.pending.delete(msg.id);
      if (msg.ok) p.resolve(msg.result);
      else p.reject(new Error(msg.error || 'worker error'));
    });
    this.child.on('exit', (code) => {
      const crashed = code !== 0;
      console.log(`[APP00] ${JSON.stringify({ event: 'DB_WORKER_EXIT', code, crash: crashed, restarts: this.restartCount })}`);
      // Reject all in-flight requests.
      for (const [id, p] of this.pending) {
        clearTimeout(p.timer);
        p.reject(new Error('DB worker exited (code=' + code + ')'));
        this.pending.delete(id);
      }
      this.child = null;
      // Safe recovery: respawn after abnormal exit (PHASE-1 gate verified crash recovery).
      if (crashed && this.restartCount < 3) {
        this.restartCount++;
        setTimeout(() => { try { this.spawn(); } catch { /* logged by exit */ } }, 300);
      }
    });
  }

  async call<T>(op: string, payload?: unknown, timeoutMs = 10000): Promise<T> {
    if (!this.child) throw new Error('DB worker not running');
    const id = randomUUID();
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error('DB worker timeout: ' + op));
      }, timeoutMs);
      this.pending.set(id, { resolve: resolve as (v: unknown) => void, reject, timer });
      this.child!.postMessage({ id, op, payload });
    });
  }

  stop(): void {
    if (!this.child) return;
    const child = this.child;
    this.child = null;
    try { child.postMessage({ id: randomUUID(), op: 'shutdown' }); } catch { /* ignore */ }
    setTimeout(() => { try { child.kill(); } catch { /* ignore */ } }, 500);
  }
}
