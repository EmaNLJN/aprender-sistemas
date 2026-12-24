import type { Operation } from './operations';
import type { Stamp } from './queue';
import { MINUTE_MS, REQUEST_TIMEOUT_MS } from './sync-limits';

const JUMP_MS = 2 * MINUTE_MS;

interface Mark {
  // Wall clock minus monotonic clock when the operation was dated.
  readonly drift: number;
  // Server minus device, as last measured then; null when the server had never said the time.
  readonly offset: number | null;
}

// Tells a device clock that was set right from one that only slept: both make the wall clock jump
// against the monotonic one, but only the first changes how far the device is from the server.

// How far the clock was set, out of a jump: what the server sees differently now. The rest of the
// jump is time asleep, which is never negative. 0 when nothing says it was set.
function settingOf(jump: number, before: number | null, offset: number): number {
  if (before === null) return 0;
  const setting = before - offset;
  // Within the error a slow request puts into the offset.
  if (Math.abs(setting) <= REQUEST_TIMEOUT_MS) return 0;
  return jump - setting < -REQUEST_TIMEOUT_MS ? 0 : setting;
}
export function createClockWatch(now: () => number, monotonic: () => number) {
  const marks = new Map<string, Mark>();
  const drift = (): number => now() - monotonic();

  // How far the wall clock jumped since the operation was dated; 0 when it did not.
  function jumpOf(operation: Operation): number {
    const mark = marks.get(operation.id);
    if (mark === undefined) return 0;
    const jump = drift() - mark.drift;
    return Math.abs(jump) > JUMP_MS ? jump : 0;
  }

  return {
    note(operations: readonly Operation[], offset: number | null): void {
      for (const { id } of operations) marks.set(id, { drift: drift(), offset });
    },
    // Whether something queued here must not leave before the server has said the time.
    jumped: (operations: readonly Operation[]): boolean =>
      operations.some((operation) => jumpOf(operation) !== 0),
    // `offset` was just measured. An operation is moved by what the clock was set since it was dated.
    correct(operations: readonly Operation[], offset: number, stamp: () => Stamp): Operation[] {
      return operations.map((operation) => {
        const jump = jumpOf(operation);
        const mark = marks.get(operation.id);
        if (jump === 0 || mark === undefined) return operation;
        marks.set(operation.id, { drift: drift(), offset });
        const setting = settingOf(jump, mark.offset, offset);
        if (setting === 0) return operation;
        const at = new Date(Date.parse(operation.at) + setting).toISOString();
        return { ...operation, id: stamp().id, at };
      });
    },
  };
}
