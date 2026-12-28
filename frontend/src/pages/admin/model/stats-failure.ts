import type { ApiFailure } from '../../../shared/api/http';
import { formatWait } from '../../../shared/lib/format-wait';
import type { FailureDescription } from '../../../shared/ui/form';
import { reactionTo } from './react-to-failure';

export const PERIOD_FIELDS = ['from', 'to', 'granularity'] as const;

const PERIOD_FIELD_NAMES: readonly string[] = PERIOD_FIELDS;
const UNPROCESSABLE = 422;
const STATS_TIMEOUT = 'stats_timeout';

export function isPeriodRejection(failure: ApiFailure): boolean {
  if (failure.kind !== 'response' || failure.status !== UNPROCESSABLE) return false;
  return Object.keys(failure.fieldErrors).some((field) => PERIOD_FIELD_NAMES.includes(field));
}

export function describeStatsFailure(
  failure: ApiFailure,
  notFoundMessage: string,
): FailureDescription | null {
  const reaction = reactionTo(failure, notFoundMessage);
  if (reaction.kind !== 'show') return null;
  if (failure.kind !== 'response' || failure.code !== STATS_TIMEOUT) return reaction.description;
  const seconds = failure.retryAfterSeconds;
  if (seconds === null) return reaction.description;
  return {
    ...reaction.description,
    generalMessages: [failure.message, `Podés volver a intentar en ${formatWait(seconds)}.`],
    retryAfterSeconds: seconds,
  };
}
