import { describe, expect, it } from 'vitest';
import { blankLabState } from '../../../entities/exercise';
import { blankRouteProgress } from '../../../entities/guide';
import { blankSnapshot } from './progress-snapshot';

describe('blankSnapshot', () => {
  it('starts from the same blank state as the stores', () => {
    expect(blankSnapshot().route).toEqual(blankRouteProgress());
    expect(blankSnapshot().lab).toEqual(blankLabState());
    expect(blankSnapshot().campaign).toEqual({ version: 1, seals: {}, checkpoints: {} });
    expect(blankSnapshot().systems).toEqual({ version: 1, records: {} });
  });
});
