import type { Operation } from './operations';
import type { QueueRecord } from './sync-records';

// Stamps the operations this change added with `epoch`, and drops the stamps of the ones that left.
export function stampEpochs(
  before: QueueRecord,
  next: QueueRecord,
  epoch: number | null,
): QueueRecord {
  const stamped = next.epochs ?? {};
  const known = new Set(before.operations.map((operation) => operation.id));
  const entries = next.operations.flatMap(({ id }) => {
    const own = stamped[id] ?? (known.has(id) ? null : epoch);
    return own === null ? [] : [[id, own] as const];
  });
  return { ...next, epochs: Object.fromEntries(entries) };
}

export function operationsOfEpoch(record: QueueRecord, epoch: number): Operation[] {
  return record.operations.filter(({ id }) => (record.epochs?.[id] ?? epoch) === epoch);
}
