import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { WRONG_PASSWORD, confirmPassword } from '../../../features/confirm-password';
import { holdSignIn, useSignOutProgress } from '../../../features/sign-in';
import { forgetContentCopy } from '../../../shared/api/content';
import { useApiClient } from '../../../shared/api/http';
import {
  PasswordField,
  REQUIRED,
  SubmitButton,
  messagesOf,
  useGuardedSubmit,
} from '../../../shared/ui/form';
import { useAccountContext } from '../model/account-context';
import { deleteOwnAccount, type AccountDeletion } from '../model/delete-own-account';
import AccountFailureNotice from './AccountFailureNotice';
import { UNDERSTOOD_REQUIRED } from './account-texts';
import IrreversibleField from './IrreversibleField';
import useAccountFailure from './use-account-failure';
import useUnmountSignal from '../../../shared/lib/use-unmount-signal';

interface DeleteValues {
  password: string;
  understood: boolean;
}

interface DeleteAccountFormProps {
  onSendingChange(sending: boolean): void;
  onDeleted(deletion: AccountDeletion): void;
}

const VISIBLE_FIELDS = ['password'] as const;
const PASSWORD_RULE = { field: 'password', wrongMessage: WRONG_PASSWORD } as const;

const DeleteAccountForm = ({ onSendingChange, onDeleted }: DeleteAccountFormProps) => {
  const client = useApiClient();
  const { account, reloadDocument } = useAccountContext();
  const unmountSignal = useUnmountSignal();
  const progress = useSignOutProgress();
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    resetField,
    formState: { errors, isSubmitting },
  } = useForm<DeleteValues>({
    criteriaMode: 'all',
    defaultValues: { password: '', understood: false },
  });
  const failure = useAccountFailure(
    {
      setError,
      setFocus,
      // The focus goes back to the password: one more Enter must not delete the account.
      onSignedInAgain: () => resetField('understood'),
    },
    VISIBLE_FIELDS,
    PASSWORD_RULE,
  );

  useEffect(() => {
    setFocus('password');
  }, [setFocus]);

  const submit = useGuardedSubmit(async ({ password }: DeleteValues) => {
    const signal = unmountSignal();
    const confirmed = await confirmPassword(client, account.id, password);
    if (!confirmed.ok) {
      failure.handle(confirmed.failure);
      return;
    }
    if (signal.aborted) return;
    onSendingChange(true);
    const deleted = await deleteOwnAccount({
      client,
      userId: account.id,
      forgetContentCopy,
      holdSignIn,
    });
    onSendingChange(false);
    if (deleted.kind === 'failed') {
      failure.handle(deleted.failure);
      return;
    }
    // Nothing of a deleted account stays behind in this browser.
    if (deleted.kind === 'deleted') progress?.afterSignOut('discard');
    if (signal.aborted) {
      void deleted.copyForgotten.then(reloadDocument);
      return;
    }
    onDeleted(deleted);
  });

  const fieldHasError = errors.password !== undefined || errors.understood !== undefined;
  return (
    <form className="form-stack" noValidate onSubmit={(event) => void handleSubmit(submit)(event)}>
      <AccountFailureNotice
        messages={messagesOf(errors.root?.serverError)}
        takeFocus={!fieldHasError}
        offerReload={failure.offerReload}
        onReload={failure.reloadDocument}
      />
      <PasswordField
        required
        label="Tu contraseña"
        autoComplete="current-password"
        registration={register('password', { required: REQUIRED })}
        messages={messagesOf(errors.password)}
      />
      <IrreversibleField
        registration={register('understood', { required: UNDERSTOOD_REQUIRED })}
        messages={messagesOf(errors.understood)}
      />
      <SubmitButton
        label="Borrar mi cuenta"
        busyLabel="Borrando…"
        busy={isSubmitting}
        waiting={failure.waiting}
      />
    </form>
  );
};

export default DeleteAccountForm;
