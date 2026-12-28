import type { ApiFailure } from '../../../shared/api/http';
import { retryAfterMessage, type FailureDescription } from '../../../shared/ui/form';
import { reactionTo } from './react-to-failure';

export const PERIOD_FIELDS = ['from', 'to', 'granularity'] as const;
export const RUN_FIELDS = ['exercise', 'since'] as const;

const NOT_FOUND = 404;
const UNPROCESSABLE = 422;
const STATS_TIMEOUT = 'stats_timeout';

export function isNotFound(failure: ApiFailure): boolean {
  return failure.kind === 'response' && failure.status === NOT_FOUND;
}

export function isRejectionOf(failure: ApiFailure, fields: readonly string[]): boolean {
  if (failure.kind !== 'response' || failure.status !== UNPROCESSABLE) return false;
  return Object.keys(failure.fieldErrors).some((field) => fields.includes(field));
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
    generalMessages: [failure.message, retryAfterMessage(seconds)],
    retryAfterSeconds: seconds,
  };
}
