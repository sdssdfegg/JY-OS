import type { TaskProgress } from '../contracts';

/**
 * Utility-process worker — simulates a long-running task with cancel support.
 * Runs in an isolated child process with Node enabled (Electron utilityProcess).
 * NOT product code.
 */

let timer: NodeJS.Timeout | null = null;
let cancelled = false;

function send(p: TaskProgress) {
  process.parentPort?.postMessage(p);
}

process.parentPort?.on('message', (e) => {
  const { durationMs, id } = e.data as { durationMs: number; id: string };
  const step = Math.max(50, Math.floor(durationMs / 10));
  let progress = 0;

  send({ id, state: 'running', progress: 0, message: 'worker started' });

  timer = setInterval(() => {
    if (cancelled) {
      if (timer) clearInterval(timer);
      send({ id, state: 'cancelled', progress, message: 'worker cancelled' });
      process.exit(0);
      return;
    }
    progress = Math.min(100, progress + 10);
    send({ id, state: 'running', progress, message: `step ${progress}%` });
    if (progress >= 100) {
      if (timer) clearInterval(timer);
      send({ id, state: 'succeeded', progress: 100, message: 'worker done' });
      process.exit(0);
    }
  }, step);
});

process.on('SIGTERM', () => {
  cancelled = true;
  if (timer) clearInterval(timer);
  process.exit(0);
});
