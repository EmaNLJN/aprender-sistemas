import { useEffect, useState } from 'react';
import type { FieldValues, Path, UseFormSetError, UseFormSetFocus } from 'react-hook-form';
import { reauthenticate, requestSignIn, useOtherAccountExit } from '../../../features/sign-in';
import { mayHaveHappened, type ApiFailure } from '../../../shared/api/http';
import { useSubmitFailure } from '../../../shared/ui/form';
import { useAccountContext } from '../model/account-context';
import { describeAccountFailure, passwordProblem } from '../model/account-failure';
import { SIGNED_IN_AGAIN } from './account-texts';

export interface PasswordRule<T extends FieldValues> {
  readonly field: Path<T>;
  readonly wrongMessage: string;
}

export interface AccountForm<T extends FieldValues> {
  readonly setError: UseFormSetError<T>;
  readonly setFocus: UseFormSetFocus<T>;
  onSignedInAgain?(): void;
}

export interface AccountFailureHandling {
  handle(failure: ApiFailure, doubtNotice?: string): void;
  readonly offerReload: boolean;
  readonly waiting: boolean;
  reloadDocument(): void;
}

const useAccountFailure = <T extends FieldValues>(
  { setError, setFocus, onSignedInAgain }: AccountForm<T>,
  visibleFields: readonly Path<T>[],
  password: PasswordRule<T>,
): AccountFailureHandling => {
  const { account, reloadDocument } = useAccountContext();
  const leaveForOtherAccount = useOtherAccountExit();
  const { waiting, show } = useSubmitFailure(setError, visibleFields);
  const [offerReload, setOfferReload] = useState(false);
  const [returns, setReturns] = useState(0);
  // An effect, so that it runs after the notice has taken the focus for itself.
  useEffect(() => {
    if (returns > 0) setFocus(password.field);
  }, [returns, setFocus, password.field]);
  const signInAgain = async (): Promise<void> => {
    const outcome = await reauthenticate(account.id, { requestSignIn, leaveForOtherAccount });
    if (outcome !== 'same-account') return;
    onSignedInAgain?.();
    setError('root.serverError', { type: 'server', message: SIGNED_IN_AGAIN });
    setReturns((count) => count + 1);
  };
  const handle = (failure: ApiFailure, doubtNotice?: string): void => {
    const problem = passwordProblem(failure, password.wrongMessage);
    if (problem !== null) {
      setError(password.field, { type: 'server', message: problem }, { shouldFocus: true });
      return;
    }
    const description = describeAccountFailure(failure, visibleFields);
    if (description.signedOut) {
      void signInAgain();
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
