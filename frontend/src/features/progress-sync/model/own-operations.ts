import { coveredByRows } from './covered-by-rows';
import { fieldKeyOf, type Operation, type OperationType } from './operations';
import type { ProgressAreas } from './server-rows';
import type { QueueRecord } from './sync-records';

// Why an operation of this document may be missing from the queue with nothing lost.
export interface Reasons {
  // The newest epoch known: what was made before it went with a «Borrar todo».
  readonly epoch: number | null;
  readonly setAside: ReadonlySet<string>;
  readonly areas: ProgressAreas;
  readonly clockOffsetMs: number;
  // What this document has on its way right now.
  readonly inFlight: ReadonlySet<string>;
}

// A newer one of the same field does not stand for these: a flag or a maximum travels with them.
const CARRIES_WHAT_ONLY_GROWS: ReadonlySet<OperationType> = new Set([
  'exercise.prediction',
  'exercise.assist',
  'exercise.hints',
  'checkpoint.answer',
  'workshop.prediction',
]);

interface Own {
  readonly operation: Operation;
  readonly epoch: number | undefined;
  readonly typed: number;
}

type Typed = (operation: Operation) => number;

const typedIn = (times: QueueRecord['typed']): Typed => {
  return (operation) => times?.[operation.id] ?? Date.parse(operation.at);
};

function replaced(mine: Own, queued: readonly Operation[], typedOf: Typed): boolean {
  if (CARRIES_WHAT_ONLY_GROWS.has(mine.operation.type)) return false;
  const key = fieldKeyOf(mine.operation);
  return queued.some((other) => fieldKeyOf(other) === key && typedOf(other) >= mine.typed);
}

function accountedFor(
  own: Own,
  queued: readonly Operation[],
  typedOf: Typed,
  reasons: Reasons,
): boolean {
  const { operation, epoch } = own;
  if (epoch !== undefined && reasons.epoch !== null && reasons.epoch > epoch) return true;
  if (reasons.setAside.has(operation.id)) return true;
  // While it travels, a newer one needs it there to be dated after it.
  if (!reasons.inFlight.has(operation.id) && replaced(own, queued, typedOf)) return true;
  return coveredByRows(operation, reasons.areas, reasons.clockOffsetMs);
}

// Keeps the order the operations were typed in, which is the order they are replayed and sent in.
function inOrder(queued: readonly Operation[], back: Own, typedOf: Typed): Operation[] {
  const later = queued.findIndex((other) => typedOf(other) > back.typed);
  const at = later === -1 ? queued.length : later;
  return [...queued.slice(0, at), back.operation, ...queued.slice(at)];
}

// The operations this document queued and does not yet know to have arrived. Tabs share the queue
// with no lock: one may write over what another just added, and only its author can tell.
export function createOwnOperations() {
  const own = new Map<string, Own>();

  return {
    has: (id: string): boolean => own.has(id),
    remember(operations: readonly Operation[], { epochs = {}, typed }: QueueRecord): void {
      const typedOf = typedIn(typed);
      for (const operation of operations)
        own.set(operation.id, {
          operation,
          epoch: epochs[operation.id],
          typed: typedOf(operation),
        });
    },
    forget(ids: Iterable<string>): void {
      for (const id of ids) own.delete(id);
    },
    clear(): void {
      own.clear();
    },
    // The record with what is missing for no reason put back; what has a reason is forgotten.
    restore(record: QueueRecord, reasons: () => Reasons): QueueRecord {
      const queued = new Set(record.operations.map((operation) => operation.id));
      const missing = [...own].filter(([id]) => !queued.has(id));
      if (missing.length === 0) return record;
      const known = reasons();
      let operations = record.operations;
      const epochs = { ...record.epochs };
      const typed = { ...record.typed };
      const typedOf = typedIn(typed);
      for (const [id, entry] of missing) {
        if (accountedFor(entry, operations, typedOf, known)) {
          own.delete(id);
          continue;
        }
        typed[id] = entry.typed;
        operations = inOrder(operations, entry, typedOf);
        if (entry.epoch !== undefined) epochs[id] = entry.epoch;
      }
      return { ...record, operations, epochs, typed };
    },
  };
}
