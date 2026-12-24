import type { ApiFailure } from '../../../shared/api/http';
import type { FailureDescription } from '../../../shared/ui/form';

export const describeAccountFailure: (
  failure: ApiFailure,
  visibleFields: readonly string[],
) => FailureDescription = () => {
  throw new Error('not implemented');
};

export const passwordProblem: (
  failure: ApiFailure,
  wrongPasswordMessage: string,
) => string | null = () => {
  throw new Error('not implemented');
};
