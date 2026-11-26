import type { SpikeApi, TaskProgress } from '../contracts';

/**
 * WP-01 automated selftest — runs when URL has ?selftest=1.
 * Emits results as [WP01] console lines captured by main process into evidence file.
 * NOT product code.
 */

interface Result {
  case: string;
  ok: boolean;
  detail: unknown;
  iso: string;
}

function emit(r: Omit<Result, 'iso'>) {
  console.log('[WP01]' + JSON.stringify({ ...r, iso: new Date().toISOString() }));
}

export async function runSelfTest(api: SpikeApi) {
  // T7: IPC ping
  try {
    const r = await api.ping();
    emit({ case: 'T7_ipc_ping', ok: r.ok === true && r.echo === 'pong', detail: r });
  } catch (e) {
    emit({ case: 'T7_ipc_ping', ok: false, detail: String(e) });
  }

  // T9: background isolated task completes
  try {
    const events: TaskProgress[] = [];
    const off = api.onTaskProgress((p) => events.push(p));
    const r = await api.runMockTask(1200);
    off();
    emit({
      case: 'T9_isolated_task_completes',
      ok: r.state === 'succeeded' && r.progress === 100 && events.some((e) => e.state === 'running'),
      detail: { final: r, eventCount: events.length, firstState: events[0]?.state }
    });
  } catch (e) {
    emit({ case: 'T9_isolated_task_completes', ok: false, detail: String(e) });
  }

  // T10: cancel releases task
  try {
    const events: TaskProgress[] = [];
    const off = api.onTaskProgress((p) => events.push(p));
    const running = api.runMockTask(8000); // long task
    await new Promise((r) => setTimeout(r, 300));
    const cancel = await api.cancelMockTask();
    const r = await running;
    off();
    emit({
      case: 'T10_cancel_releases',
      ok: cancel.accepted && r.state === 'cancelled',
      detail: { cancel, final: r, sawCancelledEvent: events.some((e) => e.state === 'cancelled') }
    });
  } catch (e) {
    emit({ case: 'T10_cancel_releases', ok: false, detail: String(e) });
  }

  // T8: file dialog requires human interaction — report as pending, not faked.
  emit({ case: 'T8_file_dialog', ok: false, detail: '需人工交互验证（自动 selftest 不触发系统对话框）' });

  emit({ case: 'SELFTEST_DONE', ok: true, detail: 'all automated cases emitted' });
}
