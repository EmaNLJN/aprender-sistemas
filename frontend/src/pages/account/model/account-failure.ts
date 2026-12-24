import { isWrongPassword } from '../../../features/confirm-password';
import type { ApiFailure } from '../../../shared/api/http';
import { describeFailure, type FailureDescription } from '../../../shared/ui/form';

const PASSWORD_REQUIRED = 423;
const SERVER_ERROR = 500;
const ACCOUNT_DISABLED = 'account_disabled';

export function describeAccountFailure(
  failure: ApiFailure,
  visibleFields: readonly string[],
): FailureDescription {
  const description = describeFailure(failure, visibleFields);
  if (failure.kind === 'response' && failure.code === ACCOUNT_DISABLED) {
    return { ...description, offerReload: true };
  }
  return description;
}

export function mayHaveHappened(failure: ApiFailure): boolean {
  if (failure.kind === 'response') return failure.status >= SERVER_ERROR;
  return failure.kind === 'network' || failure.kind === 'unexpected';
}

export function passwordProblem(failure: ApiFailure, wrongPasswordMessage: string): string | null {
  if (isWrongPassword(failure)) return wrongPasswordMessage;
  if (failure.kind === 'response' && failure.status === PASSWORD_REQUIRED) return failure.message;
  return null;
}
