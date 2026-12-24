import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { checkNewPasswordLength } from '../../../entities/session';
import { useApiClient } from '../../../shared/api/http';
import {
  MISMATCH,
  PASSWORD_HINT,
  PasswordField,
  REQUIRED,
  SubmitButton,
  messagesOf,
  useGuardedSubmit,
} from '../../../shared/ui/form';
import { changePassword } from '../api/account-endpoints';
import { useAccountContext } from '../model/account-context';
import AccountFailureNotice from './AccountFailureNotice';
import { CHANGE_UNKNOWN, CURRENT_PASSWORD_WRONG } from './account-texts';
import useAccountFailure from './use-account-failure';

interface ChangePasswordValues {
  current_password: string;
  password: string;
  password_confirmation: string;
}

interface ChangePasswordFormProps {
  onSendingChange(sending: boolean): void;
  onChanged(): void;
}

const VISIBLE_FIELDS = ['current_password', 'password', 'password_confirmation'] as const;
const PASSWORD_RULE = { field: 'current_password', wrongMessage: CURRENT_PASSWORD_WRONG } as const;

const ChangePasswordForm = ({ onSendingChange, onChanged }: ChangePasswordFormProps) => {
  const client = useApiClient();
  const { account } = useAccountContext();
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordValues>({
    criteriaMode: 'all',
    defaultValues: { current_password: '', password: '', password_confirmation: '' },
  });
  const failure = useAccountFailure({ setError, setFocus }, VISIBLE_FIELDS, PASSWORD_RULE);

  useEffect(() => {
    setFocus('current_password');
  }, [setFocus]);

  const submit = useGuardedSubmit(async (values: ChangePasswordValues) => {
    onSendingChange(true);
    const result = await changePassword(client, account.id, values);
    onSendingChange(false);
    if (result.ok) {
      onChanged();
      return;
    }
    failure.handle(result.failure, CHANGE_UNKNOWN);
  });

  const fieldHasError = VISIBLE_FIELDS.some((field) => errors[field] !== undefined);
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
        label="Contraseña actual"
        autoComplete="current-password"
        registration={register('current_password', { required: REQUIRED })}
        messages={messagesOf(errors.current_password)}
      />
      <PasswordField
        required
        label="Contraseña nueva"
        autoComplete="new-password"
        hint={PASSWORD_HINT}
        registration={register('password', {
          required: REQUIRED,
          validate: { length: (value) => value === '' || checkNewPasswordLength(value) },
        })}
        messages={messagesOf(errors.password)}
      />
      <PasswordField
        required
        label="Repetí la contraseña nueva"
        autoComplete="new-password"
        registration={register('password_confirmation', {
          required: REQUIRED,
          validate: { same: (value, values) => value === values.password || MISMATCH },
        })}
        messages={messagesOf(errors.password_confirmation)}
      />
      <SubmitButton
        label="Cambiar la contraseña"
        busyLabel="Cambiando la contraseña…"
        busy={isSubmitting}
        waiting={failure.waiting}
      />
    </form>
  );
};

export default ChangePasswordForm;
