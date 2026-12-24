import { describe, expect, it } from 'vitest';
import type { Operation } from './operations';
import { stampTyped } from './queue-epochs';
import type { QueueRecord } from './sync-records';

const reflection = (id: string, text: string, at: string): Operation => ({
  id,
  at,
  type: 'exercise.reflection',
  exerciseId: 'rust-01',
  text,
});
const queueOf = (operations: Operation[], typed?: Record<string, number>): QueueRecord => ({
  format: 1,
  touchedAt: '2026-10-28T12:00:00.000Z',
  operations,
  typed,
});

describe('stampTyped', () => {
  const first = reflection('a', 'uno', '2026-10-28T12:00:00.000Z');

  it('keeps the time of what was only dated again', () => {
    const redated = reflection('b', 'uno', '2026-10-28T12:01:00.000Z');

    const next = stampTyped(queueOf([first], { a: 100 }), queueOf([redated]), 900);

    expect(next.typed).toEqual({ b: 100 });
  });

  it('dates what was typed now, and drops the times of what left', () => {
    const other = reflection('b', 'dos', '2026-10-28T12:00:01.000Z');

    const next = stampTyped(queueOf([first], { a: 100 }), queueOf([other]), 900);

    expect(next.typed).toEqual({ b: 900 });
  });
});
