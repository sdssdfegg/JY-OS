import { describe, it, expect } from 'vitest';
import { IPC_CHANNELS, UI_READY_CHANNEL, SAFE_STORAGE_TEST_CHANNEL, probeSafeStorage, type SafeStorageAdapter } from './contracts';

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

/**
 * R3A: safeStorage unavailable branch — controlled status, no crash, no plaintext fallback.
 * Uses a mock adapter; does not touch Windows DPAPI/key environment.
 */
describe('R3A safeStorage unavailable (mock)', () => {
  it('returns controlled unavailable status without throwing', () => {
    const unavailable: SafeStorageAdapter = {
      isEncryptionAvailable: () => false,
      encryptString: () => { throw new Error('must not be called when unavailable'); },
      decryptString: () => { throw new Error('must not be called when unavailable'); }
    };
    const r = probeSafeStorage(unavailable);
    expect(r.available).toBe(false);
    expect(r.roundtrip).toBe(false);
    expect(r.error).toBeUndefined();
  });

  it('returns controlled error when encryption throws', () => {
    const throwing: SafeStorageAdapter = {
      isEncryptionAvailable: () => true,
      encryptString: () => { throw new Error('mock failure'); },
      decryptString: () => ''
    };
    const r = probeSafeStorage(throwing);
    expect(r.available).toBe(false);
    expect(typeof r.error).toBe('string');
  });

  it('round-trips a fake value with a mock adapter', () => {
    const ok: SafeStorageAdapter = {
      isEncryptionAvailable: () => true,
      encryptString: (v) => Buffer.from(v, 'utf8'),
      decryptString: (b) => b.toString('utf8')
    };
    expect(probeSafeStorage(ok, 'unit-fake')).toEqual({ available: true, roundtrip: true });
  });
});
