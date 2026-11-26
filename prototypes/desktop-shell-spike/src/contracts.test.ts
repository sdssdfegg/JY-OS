import { describe, it, expect } from 'vitest';
import { IPC_CHANNELS, UI_READY_CHANNEL, SAFE_STORAGE_TEST_CHANNEL } from './contracts';

/**
 * R2-06.2 minimal Vitest smoke test — verifies TS7/Vite/Vitest chain runs.
 * NOT product code.
 */
describe('WP-01 contracts smoke', () => {
  it('exposes exactly four spike IPC channels', () => {
    expect(Object.values(IPC_CHANNELS)).toEqual([
      'spike:ping',
      'spike:open-text-file',
      'spike:run-mock-task',
      'spike:cancel-mock-task'
    ]);
  });

  it('exposes readiness and safeStorage test channels', () => {
    expect(UI_READY_CHANNEL).toBe('spike:ui-ready');
    expect(SAFE_STORAGE_TEST_CHANNEL).toBe('spike:safe-storage-test');
  });
});
