import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { WRONG_PASSWORD, confirmPassword } from '../../../features/confirm-password';
import { useApiClient } from '../../../shared/api/http';
import {
  PasswordField,
  REQUIRED,
  SubmitButton,
  messagesOf,
  useGuardedSubmit,
} from '../../../shared/ui/form';
import { exportAccountData } from '../api/account-endpoints';
import { useAccountContext } from '../model/account-context';
import AccountFailureNotice from './AccountFailureNotice';
import useAccountFailure from './use-account-failure';
import useUnmountSignal from '../../../shared/lib/use-unmount-signal';

interface DownloadValues {
  password: string;
}

interface DownloadDataFormProps {
  save(blob: Blob, filename: string): void;
  onSaved(filename: string): void;
}

const VISIBLE_FIELDS = ['password'] as const;
const PASSWORD_RULE = { field: 'password', wrongMessage: WRONG_PASSWORD } as const;

const DownloadDataForm = ({ save, onSaved }: DownloadDataFormProps) => {
  const client = useApiClient();
  const { account } = useAccountContext();
  const unmountSignal = useUnmountSignal();
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<DownloadValues>({ criteriaMode: 'all', defaultValues: { password: '' } });
  const failure = useAccountFailure({ setError, setFocus }, VISIBLE_FIELDS, PASSWORD_RULE);

  useEffect(() => {
    setFocus('password');
  }, [setFocus]);

  const submit = useGuardedSubmit(async ({ password }: DownloadValues) => {
    const signal = unmountSignal();
    const confirmed = await confirmPassword(client, account.id, password);
    if (!confirmed.ok) {
      failure.handle(confirmed.failure);
      return;
    }
    if (signal.aborted) return;
    const file = await exportAccountData(client, account.id, signal);
    if (signal.aborted) return;
    if (!file.ok) {
      failure.handle(file.failure);
      return;
    }
    save(file.value.blob, file.value.filename);
    onSaved(file.value.filename);
  });

  return (
    <form className="form-stack" noValidate onSubmit={(event) => void handleSubmit(submit)(event)}>
      <AccountFailureNotice
        messages={messagesOf(errors.root?.serverError)}
        takeFocus={errors.password === undefined}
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
      <SubmitButton
        label="Descargar mis datos"
        busyLabel="Preparando el archivo…"
        busy={isSubmitting}
        waiting={failure.waiting}
      />
    </form>
  );
};

export default DownloadDataForm;
