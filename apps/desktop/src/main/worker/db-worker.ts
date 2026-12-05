/**
 * PHASE-1 single-writer Utility Process entry.
 * Receives typed messages from main process, runs all DB operations here.
 * No direct renderer access. DB never crosses process boundary.
 */
import { DatabaseService } from '../data/database';
import { Repositories } from '../data/repositories';
import { AssetStore } from '../data/asset-store';

const port = (process as unknown as { parentPort?: { postMessage(m: unknown): void; on(e: 'message', cb: (m: unknown) => void): void } }).parentPort;
function send(msg: unknown): void { port?.postMessage(msg); }

let svc: DatabaseService | null = null;
let repos: Repositories | null = null;
let assets: AssetStore | null = null;

function ensure(): { svc: DatabaseService; repos: Repositories; assets: AssetStore } {
  if (!svc) {
    // userDataDir is always injected by the main process via env; no electron API needed in worker.
    const userDataDir = process.env.JYOS_USER_DATA;
    if (!userDataDir) throw new Error('JYOS_USER_DATA not injected');
    svc = new DatabaseService(userDataDir);
    svc.open();
    repos = new Repositories(svc);
    assets = new AssetStore(svc);
    send({ type: 'log', text: 'db opened version=' + svc.getVersion() });
  }
  return { svc, repos: repos!, assets: assets! };
}

port?.on('message', async (event: unknown) => {
  // Electron Utility Process delivers a MessageEvent; payload is in event.data.
  const data = (event && typeof event === 'object' && 'data' in event)
    ? (event as { data: unknown }).data
    : event;
  const msg = data as { id: string; op: string; payload?: unknown };
  try {
    switch (msg.op) {
      case 'ping': send({ id: msg.id, ok: true, result: { pong: true } }); break;
      case 'open': { const r = ensure(); send({ id: msg.id, ok: true, result: { version: r.svc.getVersion(), paths: r.svc.getPaths() } }); break; }
      case 'integrity': send({ id: msg.id, ok: true, result: { ok: ensure().svc.integrityCheck() } }); break;
      // R1-4: worker-internal backup; only the backup NAME crosses the boundary.
      case 'backup': {
        const r = await ensure().svc.backup((msg.payload as { label?: string } | undefined)?.label);
        send({ id: msg.id, ok: true, result: r });
        break;
      }
      // R1-4: worker-internal restore; renderer supplies only a validated backup name.
      case 'restore': {
        const p = msg.payload as { backupName: string };
        const r = await ensure().svc.restore(p.backupName);
        send({ id: msg.id, ok: true, result: r });
        break;
      }
      // R1-2: worker queries the REAL ref count internally; no renderer count accepted.
      case 'assetDelete': {
        const a = ensure().assets;
        const p = msg.payload as { assetId: string };
        send({ id: msg.id, ok: true, result: a.deleteAsset(p.assetId) });
        break;
      }
      case 'recoverOrphans': {
        send({ id: msg.id, ok: true, result: ensure().assets.recoverOrphans() });
        break;
      }
      case 'repo': {
        const r = ensure().repos;
        const p = msg.payload as { method: string; args: unknown[] };
        const fn = (r as unknown as Record<string, (...a: unknown[]) => unknown>)[p.method];
        if (typeof fn !== 'function') throw new Error('Unknown repository method: ' + p.method);
        const result = fn.apply(r, p.args || []);
        send({ id: msg.id, ok: true, result: result ?? null });
        break;
      }
      case 'assetWrite': {
        const a = ensure().assets;
        const p = msg.payload as { bytes: number[]; ext?: string };
        send({ id: msg.id, ok: true, result: a.write(Buffer.from(p.bytes), p.ext) });
        break;
      }
      case 'assetRead': {
        const a = ensure().assets;
        const p = msg.payload as { fileRef: string };
        send({ id: msg.id, ok: true, result: { bytes: Array.from(a.read(p.fileRef)) } });
        break;
      }
      case 'shutdown': {
        svc?.close(); svc = null; repos = null; assets = null;
        send({ id: msg.id, ok: true, result: { closed: true } });
        setTimeout(() => process.exit(0), 50);
        break;
      }
      default: send({ id: msg.id, ok: false, error: 'Unknown op: ' + msg.op });
    }
  } catch (e) {
    send({ id: msg.id, ok: false, error: e instanceof Error ? e.message : String(e) });
  }
});

send({ type: 'ready' });
