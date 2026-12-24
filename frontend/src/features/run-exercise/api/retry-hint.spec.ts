import { describe, expect, it } from 'vitest';
import { retryHint } from './retry-hint';

describe('retryHint, when the student may run again (FR-011)', () => {
  const NOW = new Date(2026, 9, 28, 10, 15, 0);

  it.for([
    [40, 'Podés volver a ejecutar en 40 s.'],
    [0, 'Podés volver a ejecutar en 1 s.'],
    [119, 'Podés volver a ejecutar en 119 s.'],
    [120, 'Podés volver a ejecutar en 2 min.'],
    [7199, 'Podés volver a ejecutar en 120 min.'],
    [7200, 'Podés volver a ejecutar a las 12:15.'],
    [7230, 'Podés volver a ejecutar a las 12:16.'],
    [90_000, 'Podés volver a ejecutar a las 11:15.'],
  ] as const)('after %i s says «%s»', ([seconds, text]) => {
    expect(retryHint(seconds, NOW)).toBe(text);
  });
});
