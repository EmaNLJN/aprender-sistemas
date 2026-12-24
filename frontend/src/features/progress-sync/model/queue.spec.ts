import { describe, expect, it } from 'vitest';
import type { Operation } from './operations';
import { dateFollowers, enqueue, nextBatch, settle } from './queue';

function stamps(): () => { id: string; at: string } {
  let next = 0;
  return () => {
    next += 1;
    return { id: `op-${next}`, at: `2026-10-05T12:00:0${next}.000Z` };
  };
}

describe('enqueue', () => {
  it('folds successive writes of a field into one operation with the last value and a new id', () => {
    const stamp = stamps();
    const queue = enqueue(
      [],
      [
        { type: 'exercise.reflection', exerciseId: 'rust-01', text: 'P' },
        { type: 'exercise.reflection', exerciseId: 'rust-01', text: 'Pr' },
        { type: 'exercise.reflection', exerciseId: 'rust-01', text: 'Pri' },
      ],
      new Set(),
      stamp,
    );
    expect(queue).toEqual([
      {
        type: 'exercise.reflection',
        exerciseId: 'rust-01',
        text: 'Pri',
        id: 'op-3',
        at: '2026-10-05T12:00:03.000Z',
      },
    ]);
  });

  it('never replaces an operation that is on its way', () => {
    const stamp = stamps();
    const first = enqueue(
      [],
      [{ type: 'route.note', language: 'rust', field: 'next', body: 'a' }],
      new Set(),
      stamp,
    );
    const queue = enqueue(
      first,
      [{ type: 'route.note', language: 'rust', field: 'next', body: 'ab' }],
      new Set(['op-1']),
      stamp,
    );
    expect(queue.map((operation) => operation.id)).toEqual(['op-1', 'op-2']);
  });

  it('joins the flags of exercise.assist and keeps the highest revealed hint count', () => {
    const queue = enqueue(
      [],
      [
        { type: 'exercise.assist', exerciseId: 'rust-01', assisted: true },
        { type: 'exercise.assist', exerciseId: 'rust-01', solutionSeen: true },
        { type: 'exercise.hints', exerciseId: 'rust-01', revealed: 3 },
        { type: 'exercise.hints', exerciseId: 'rust-01', revealed: 2 },
      ],
      new Set(),
      stamps(),
    );
    expect(queue).toHaveLength(2);
    expect(queue[0]).toMatchObject({
      type: 'exercise.assist',
      exerciseId: 'rust-01',
      assisted: true,
      solutionSeen: true,
    });
    expect(queue[1]).toMatchObject({ type: 'exercise.hints', exerciseId: 'rust-01', revealed: 3 });
  });
});

describe('nextBatch', () => {
  const queue: Operation[] = Array.from({ length: 205 }, (_, index) => ({
    id: `op-${index}`,
    at: '2026-10-05T12:00:00.000Z',
    type: 'route.mark',
    kind: 'step',
    itemKey: `rust-1-${index}`,
    marked: true,
  }));

  it('takes at most 200 operations (http.md §3.7)', () => {
    expect(nextBatch(queue, new Set(), { maxOperations: 200, maxBytes: 1_572_864 })).toHaveLength(
      200,
    );
  });

  it('stops before the byte budget and skips what is on its way', () => {
    const batch = nextBatch(queue, new Set(['op-0']), {
      maxOperations: 200,
      maxBytes: 512 + 3 * 120,
    });
    expect(batch.map((operation) => operation.id)).toEqual(['op-1', 'op-2', 'op-3']);
  });
});

describe('nextBatch with an operation that does not fit', () => {
  const draft = (id: string, exerciseId: string, code: string): Operation => ({
    id,
    at: '2026-10-05T12:00:00.000Z',
    type: 'exercise.draft',
    exerciseId,
    code,
    starterHash: null,
  });
  const limits = { maxOperations: 200, maxBytes: 1_000 };
  const idsOf = (queue: Operation[]) =>
    nextBatch(queue, new Set(), limits).map((operation) => operation.id);

  it('goes on with the ones behind it, so it does not hold the whole queue', () => {
    const queue = [
      draft('small', 'rust-01', 'a'),
      draft('huge', 'rust-02', 'a'.repeat(2_000)),
      draft('last', 'go-01', 'a'),
    ];
    expect(idsOf(queue)).toEqual(['small', 'last']);
  });

  it('keeps the order of each field: nothing overtakes a change of its own field', () => {
    const queue = [
      draft('older', 'rust-01', 'a'.repeat(2_000)),
      draft('newer', 'rust-01', 'a'),
      draft('other', 'go-01', 'a'),
    ];
    expect(idsOf(queue)).toEqual(['other']);
  });
});

describe('settle', () => {
  it('drops applied, duplicate and rejected operations, counts rejections and returns stale ones', () => {
    const operations = enqueue(
      [],
      [
        { type: 'route.mark', kind: 'step', itemKey: 'a', marked: true },
        { type: 'route.mark', kind: 'step', itemKey: 'b', marked: true },
        { type: 'route.mark', kind: 'step', itemKey: 'c', marked: true },
        { type: 'route.quiz', stepId: 'd', answer: 1, contentVersion: 'x' },
        { type: 'route.mark', kind: 'step', itemKey: 'e', marked: true },
      ],
      new Set(),
      stamps(),
    );
    const settlement = settle(operations, operations.slice(0, 4), [
      { id: 'op-1', status: 'applied' },
      { id: 'op-2', status: 'duplicate', reason: 'invalid' },
      { id: 'op-3', status: 'rejected', reason: 'unknown_reference' },
      { id: 'op-4', status: 'stale_content' },
    ]);
    expect(settlement.remaining.map((operation) => operation.id)).toEqual(['op-5']);
    expect(settlement.answered.map((operation) => operation.id)).toEqual([
      'op-1',
      'op-2',
      'op-3',
      'op-4',
    ]);
    expect(settlement.refused.map((operation) => operation.id)).toEqual(['op-2', 'op-3']);
    expect(settlement.stale.map((operation) => operation.id)).toEqual(['op-4']);
  });
});

describe('dateFollowers', () => {
  const START = Date.UTC(2026, 9, 5, 12);
  const at = (seconds: number) => new Date(START + seconds * 1000).toISOString();
  const written = (id: string, seconds: number): Operation => ({
    type: 'exercise.reflection',
    exerciseId: 'rust-01',
    text: id,
    id,
    at: at(seconds),
  });
  const datedAt = (now: number, queue: readonly Operation[]) =>
    dateFollowers(queue, [], new Set(), () => ({ id: 'new-id', at: at(now) }));

  it('never dates past now what follows an operation that is no longer on its way', () => {
    const [, second] = datedAt(10, [written('first', 0), written('second', 1)]);
    expect(second.at).toBe(at(10));
  });

  it('dates the third change after the second one as dated, not after the first', () => {
    const queue = [written('first', 0), written('second', 1), written('third', 2)];
    expect(datedAt(1_000, queue).map((operation) => operation.at)).toEqual([
      at(0),
      at(60),
      at(120),
    ]);
  });

  it('gives a new id to what it moves, and keeps the one of what it leaves alone', () => {
    const [first, moved] = datedAt(10, [written('first', 0), written('second', 1)]);
    expect([first.id, moved.id]).toEqual(['first', 'new-id']);
    const [, kept] = datedAt(1_000, [written('first', 0), written('second', 90)]);
    expect(kept).toEqual(written('second', 90));
  });
});
