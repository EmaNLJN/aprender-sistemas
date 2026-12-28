import { useEffect, useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { PrivacyNoticeDialog } from '../../../entities/privacy-notice';
import type { PublishedUser } from '../../../entities/session';
import { useApiClient } from '../../../shared/api/http';
import {
  PasswordField,
  ServerError,
  TextField,
  describeFailure,
  messagesOf,
  useGuardedSubmit,
  useSubmitFailure,
  SubmitButton,
} from '../../../shared/ui/form';
import { login } from '../api/access-endpoints';
import AccessHeading from './AccessHeading';
import { REQUIRED } from './access-texts';

interface LoginValues {
  email: string;
  password: string;
  remember: boolean;
}

interface LoginFormProps {
  readonly headingLevel: 1 | 2;
  readonly initialEmail: string;
  readonly notice: string | null;
  readonly passwordResetByMail: boolean;
  onSignedIn(user: PublishedUser): void;
  onForgotPassword(email: string): void;
}

const VISIBLE_FIELDS = ['email', 'password'] as const;

const LoginForm = ({
  headingLevel,
  initialEmail,
  notice,
  passwordResetByMail,
  onSignedIn,
  onForgotPassword,
}: LoginFormProps) => {
  const client = useApiClient();
  const rememberId = useId();
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    criteriaMode: 'all',
    defaultValues: { email: initialEmail, password: '', remember: false },
  });
  const { waiting, show } = useSubmitFailure(setError, VISIBLE_FIELDS);

  useEffect(() => {
    setFocus(initialEmail === '' ? 'email' : 'password');
  }, [setFocus, initialEmail]);

  const submit = useGuardedSubmit(async (values: LoginValues) => {
    const result = await login(client, values);
    if (result.ok) {
      onSignedIn(result.value);
      return;
    }
    show(describeFailure(result.failure, VISIBLE_FIELDS));
  });

  const fieldHasError = errors.email !== undefined || errors.password !== undefined;
  return (
    <>
      <form
        className="form-stack"
        noValidate
        onSubmit={(event) => void handleSubmit(submit)(event)}
      >
        <AccessHeading level={headingLevel}>Ingresá al taller</AccessHeading>
        <p>Usá el email con el que te invitaron.</p>
        {notice === null ? null : (
          <p className="access-notice" role="status">
            {notice}
          </p>
        )}
        <ServerError messages={messagesOf(errors.root?.serverError)} takeFocus={!fieldHasError} />
        <TextField
          label="Email"
          type="email"
          autoComplete="username"
          required
          registration={register('email', { required: REQUIRED })}
          messages={messagesOf(errors.email)}
        />
        <PasswordField
          label="Contraseña"
          autoComplete="current-password"
          required
          registration={register('password', { required: REQUIRED })}
          messages={messagesOf(errors.password)}
        />
        <div className="form-check">
          <input
            id={rememberId}
            type="checkbox"
            aria-describedby={`${rememberId}-hint`}
            {...register('remember')}
          />
          <label htmlFor={rememberId}>Recordarme en este navegador por 30 días</label>
        </div>
        <p id={`${rememberId}-hint`} className="form-hint">
          No la marques en una computadora compartida.
        </p>
        <SubmitButton
          label="Ingresar"
          busyLabel="Ingresando…"
          busy={isSubmitting}
          waiting={waiting}
        />
        {passwordResetByMail ? (
          <button
            type="button"
            className="text-button"
            onClick={() => onForgotPassword(getValues('email'))}
          >
            ¿Te olvidaste la contraseña?
          </button>
        ) : (
          <p className="form-hint">
            ¿Te olvidaste la contraseña? Pedile un enlace nuevo a quien administra el taller.
          </p>
        )}
        <button type="button" className="text-button" onClick={() => setPrivacyOpen(true)}>
          Aviso de privacidad
        </button>
      </form>
      {privacyOpen ? <PrivacyNoticeDialog onClose={() => setPrivacyOpen(false)} /> : null}
    </>
  );
};

export default LoginForm;
