import { useState } from 'react';
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { reauthenticate, requestSignIn } from '../../../features/sign-in';
import type { ApiFailure } from '../../../shared/api/http';
import { useSubmitFailure } from '../../../shared/ui/form';
import { useAccountContext } from '../model/account-context';
import { describeAccountFailure, mayHaveHappened, passwordProblem } from '../model/account-failure';

export interface PasswordRule<T extends FieldValues> {
  readonly field: Path<T>;
  readonly wrongMessage: string;
}

export interface AccountFailureHandling {
  handle(failure: ApiFailure, doubtNotice?: string): void;
  readonly offerReload: boolean;
  readonly waiting: boolean;
  reloadDocument(): void;
}

const useAccountFailure = <T extends FieldValues>(
  setError: UseFormSetError<T>,
  visibleFields: readonly Path<T>[],
  password: PasswordRule<T>,
): AccountFailureHandling => {
  const { account, reloadDocument } = useAccountContext();
  const { waiting, show } = useSubmitFailure(setError, visibleFields);
  const [offerReload, setOfferReload] = useState(false);
  const handle = (failure: ApiFailure, doubtNotice?: string): void => {
    const problem = passwordProblem(failure, password.wrongMessage);
    if (problem !== null) {
      setError(password.field, { type: 'server', message: problem }, { shouldFocus: true });
      return;
    }
    const description = describeAccountFailure(failure, visibleFields);
    if (description.signedOut) {
      void reauthenticate(account.id, { requestSignIn, reloadDocument });
      return;
    }
    const doubted = doubtNotice !== undefined && mayHaveHappened(failure);
    show(
      doubted
        ? { ...description, generalMessages: [...description.generalMessages, doubtNotice] }
        : description,
    );
    setOfferReload(description.offerReload);
  };
  return { handle, offerReload, waiting, reloadDocument };
};

export default useAccountFailure;
