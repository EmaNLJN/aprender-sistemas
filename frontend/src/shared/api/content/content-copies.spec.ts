import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { forgetContentCopy } from './content-copies';
import { createFakeIndexedDb } from './fake-indexed-db';

describe('forgetContentCopy', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('waits for the clear, and gives up on a silent database after 3 seconds', async () => {
    vi.stubGlobal('indexedDB', createFakeIndexedDb('silent').factory);
    let forgotten = false;
    void forgetContentCopy().then(() => {
      forgotten = true;
    });
    await vi.advanceTimersByTimeAsync(2_999);
    expect(forgotten).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(forgotten).toBe(true);
  });
});
