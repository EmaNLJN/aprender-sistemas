import { afterEach, describe, expect, it } from 'vitest';
import { currentProgressSync, shareProgressSync } from './current-progress-sync';
import type { ProgressSync } from './types';

afterEach(() => shareProgressSync(null));

describe('currentProgressSync', () => {
  it('is null until the boot stage shares the engine', () => {
    expect(currentProgressSync()).toBeNull();
    const sync = { exerciseSummary: () => null } as unknown as ProgressSync;
    shareProgressSync(sync);
    expect(currentProgressSync()).toBe(sync);
  });
});
