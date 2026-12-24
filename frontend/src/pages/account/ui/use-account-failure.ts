import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import type { ApiFailure } from '../../../shared/api/http';

export interface PasswordRule<T extends FieldValues> {
  readonly field: Path<T>;
  readonly wrongMessage: string;
}

export interface AccountFailureHandling {
  handle(failure: ApiFailure): void;
  readonly offerReload: boolean;
  readonly waiting: boolean;
  reloadDocument(): void;
}

const useAccountFailure: <T extends FieldValues>(
  setError: UseFormSetError<T>,
  visibleFields: readonly Path<T>[],
  password: PasswordRule<T>,
) => AccountFailureHandling = () => {
  throw new Error('not implemented');
};

export default useAccountFailure;
