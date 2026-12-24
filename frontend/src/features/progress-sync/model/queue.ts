import { fieldKeyOf, type Operation, type OperationBody } from './operations';
import type { SyncResult } from './server-rows';
import { ENVELOPE_OVERHEAD_BYTES, REQUEST_TIMEOUT_MS } from './sync-limits';

export interface Stamp {
  readonly id: string;
  readonly at: string;
}

function coalesced(waiting: Operation, body: OperationBody): OperationBody {
  if (waiting.type === 'exercise.assist' && body.type === 'exercise.assist') {
    const assisted = waiting.assisted === true || body.assisted === true;
    const solutionSeen = waiting.solutionSeen === true || body.solutionSeen === true;
    return {
      type: 'exercise.assist',
      exerciseId: body.exerciseId,
      ...(assisted ? { assisted: true as const } : {}),
      ...(solutionSeen ? { solutionSeen: true as const } : {}),
    };
  }
  if (waiting.type === 'exercise.hints' && body.type === 'exercise.hints') {
    return { ...body, revealed: Math.max(waiting.revealed, body.revealed) };
  }
  return body;
}

// A new change replaces the waiting operation of its field with a fresh id: another tab may be
// sending the old one, and reusing its id would answer uuid_reused (research-d1c.md, R5).
export function enqueue(
  queue: readonly Operation[],
  bodies: readonly OperationBody[],
  inFlight: ReadonlySet<string>,
  stamp: () => Stamp,
): Operation[] {
  const waiting = new Map<string, Operation>();
  for (const operation of queue) {
    if (!inFlight.has(operation.id)) waiting.set(fieldKeyOf(operation), operation);
  }
  const replaced = new Set<Operation>();
  const added: Operation[] = [];
  for (const body of bodies) {
    const key = fieldKeyOf(body);
    const previous = waiting.get(key);
    if (previous !== undefined) replaced.add(previous);
    const operation = {
      ...(previous === undefined ? body : coalesced(previous, body)),
      ...stamp(),
    } as Operation;
    waiting.set(key, operation);
    added.push(operation);
  }
  return [...queue, ...added].filter((operation) => !replaced.has(operation));
}

// Two operations of one field: the second was made while the first travelled. The server applied the
// first one no later than its `at` plus the limit of a request (device clock), so the second is dated
// there at least, or it could lose to it (FR-002). Never past `stamp`, so a tab reopened days later
// does not win over what another device wrote since. Measured from the first one, doing it again
// never passes that limit, and once the limit is past it moves nothing. While the first one is still
// on its way the limit itself is used, even if it is ahead of `stamp`.
function datedAfter(
  earlier: Operation,
  later: Operation,
  earlierOnItsWay: boolean,
  stamp: () => Stamp,
): Operation {
  const fresh = stamp();
  const latest = Date.parse(earlier.at) + REQUEST_TIMEOUT_MS;
  const floor = earlierOnItsWay
    ? latest
    : Math.max(Date.parse(earlier.at), Math.min(Date.parse(fresh.at), latest));
  if (floor <= Date.parse(later.at)) return later;
  return { ...later, id: fresh.id, at: new Date(floor).toISOString() };
}

// `answered` are the operations that already left the queue; `onItsWay`, the ones that may still
// reach the server, where a new id would add a second copy. Returns the same list when nothing moved.
export function dateFollowers(
  queue: readonly Operation[],
  answered: readonly Operation[],
  onItsWay: ReadonlySet<string>,
  stamp: () => Stamp,
  // Whether this document may date the operation: another tab dates its own.
  mayDate: (operation: Operation) => boolean = () => true,
): readonly Operation[] {
  const earlierByField = new Map(answered.map((operation) => [fieldKeyOf(operation), operation]));
  const answeredIds = new Set(answered.map((operation) => operation.id));
  let moved = false;
  const dated = queue.map((operation) => {
    if (answeredIds.has(operation.id)) return operation;
    const key = fieldKeyOf(operation);
    const earlier = earlierByField.get(key);
    const next =
      earlier === undefined || onItsWay.has(operation.id) || !mayDate(operation)
        ? operation
        : datedAfter(earlier, operation, onItsWay.has(earlier.id), stamp);
    moved ||= next !== operation;
    earlierByField.set(key, next);
    return next;
  });
  return moved ? dated : queue;
}

function byteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function nextBatch(
  queue: readonly Operation[],
  inFlight: ReadonlySet<string>,
  limits: { readonly maxOperations: number; readonly maxBytes: number },
): Operation[] {
  const batch: Operation[] = [];
  let bytes = ENVELOPE_OVERHEAD_BYTES;
  const heldFields = new Set<string>();
  for (const operation of queue) {
    if (inFlight.has(operation.id)) continue;
    if (batch.length === limits.maxOperations) break;
    const key = fieldKeyOf(operation);
    const size = byteLength(JSON.stringify(operation)) + 1;
    if (heldFields.has(key) || bytes + size > limits.maxBytes) {
      heldFields.add(key);
      continue;
    }
    batch.push(operation);
    bytes += size;
  }
  return batch;
}

export interface Settlement {
  readonly remaining: Operation[];
  readonly answered: Operation[];
  readonly refused: Operation[];
  readonly stale: Operation[];
}

const REJECTION_REASONS = new Set(['invalid', 'out_of_range', 'unknown_reference']);

function isRejection(result: SyncResult): boolean {
  if (result.status === 'rejected' || result.status === 'uuid_reused') return true;
  return result.status === 'duplicate' && REJECTION_REASONS.has(result.reason ?? '');
}

function isStale(result: SyncResult): boolean {
  return result.status === 'stale_content' || result.reason === 'stale_content';
}

export function settle(
  queue: readonly Operation[],
  batch: readonly Operation[],
  results: readonly SyncResult[],
): Settlement {
  const resultsById = new Map(results.map((result) => [result.id, result]));
  const answered: Operation[] = [];
  const refused: Operation[] = [];
  const stale: Operation[] = [];
  for (const operation of batch) {
    const result = resultsById.get(operation.id);
    if (result === undefined) continue;
    answered.push(operation);
    if (isRejection(result)) refused.push(operation);
    if (isStale(result)) stale.push(operation);
  }
  const done = new Set(answered.map((operation) => operation.id));
  return {
    remaining: queue.filter((operation) => !done.has(operation.id)),
    answered,
    refused,
    stale,
  };
}
