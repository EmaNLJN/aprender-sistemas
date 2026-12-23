import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import type { FailureDescription } from './describe-failure';
import { showFailure } from './show-failure';
import useRetryCountdown from './use-retry-countdown';

const useSubmitFailure = <T extends FieldValues>(
  setError: UseFormSetError<T>,
  visibleFields: readonly Path<T>[],
) => {
  const { waiting, start } = useRetryCountdown();
  const show = (description: FailureDescription): void => {
    showFailure(setError, description, visibleFields);
    start(description.retryAfterSeconds ?? 0);
  };
  return { waiting, show };
};

export default useSubmitFailure;
