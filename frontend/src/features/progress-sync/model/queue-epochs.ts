import { fieldKeyOf, isKnownOperation, type Operation } from './operations';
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

const bodyOf = (operation: Operation): string =>
  JSON.stringify({ ...operation, id: undefined, at: undefined });

// One that was only dated again keeps the time of the one it stands for.
export function stampTyped(before: QueueRecord, next: QueueRecord, now: number): QueueRecord {
  const typed = { ...before.typed, ...next.typed };
  const kept = new Set(next.operations.map((operation) => operation.id));
  const gone = before.operations.filter((operation) => !kept.has(operation.id));
  const known = new Set(before.operations.map((operation) => operation.id));
  const entries = next.operations.flatMap((operation) => {
    const own = typed[operation.id];
    if (own !== undefined) return [[operation.id, own] as const];
    if (known.has(operation.id)) return [];
    const redated = gone.find(
      (other) => fieldKeyOf(other) === fieldKeyOf(operation) && bodyOf(other) === bodyOf(operation),
    );
    return [[operation.id, (redated && typed[redated.id]) ?? now] as const];
  });
  return { ...next, typed: Object.fromEntries(entries) };
}

export function operationsOfEpoch(record: QueueRecord, epoch: number): Operation[] {
  return record.operations.filter(
    (operation) =>
      isKnownOperation(operation) && (record.epochs?.[operation.id] ?? epoch) === epoch,
  );
}
