import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { vi } from 'vitest';
import { wait } from './wait';

describe('wait', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('resolves once the time has passed, and not before', async () => {
    let done = false;
    void wait(2_000, new AbortController().signal).then(() => {
      done = true;
    });
    await vi.advanceTimersByTimeAsync(1_999);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(done).toBe(true);
  });

  it('resolves as soon as the signal aborts', async () => {
    const controller = new AbortController();
    let done = false;
    void wait(60_000, controller.signal).then(() => {
      done = true;
    });
    controller.abort();
    await vi.advanceTimersByTimeAsync(0);
    expect(done).toBe(true);
  });

  it('resolves at once with a signal that already aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(wait(60_000, controller.signal)).resolves.toBeUndefined();
  });
});
