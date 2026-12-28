import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useApiClient, type ApiFailure } from '../../../shared/api/http';
import {
  ServerError,
  TextField,
  describeFailure,
  messagesOf,
  useGuardedSubmit,
  useSubmitFailure,
  SubmitButton,
  type FailureDescription,
} from '../../../shared/ui/form';
import { requestResetLink } from '../api/access-endpoints';
import AccessHeading from './AccessHeading';
import { ASK_ADMIN_FOR_LINK, REQUIRED, RESET_LINK_SENT } from './access-texts';

interface ForgotPasswordValues {
  email: string;
}

interface ForgotPasswordFormProps {
  readonly headingLevel: 1 | 2;
  readonly initialEmail: string;
  onBack(email: string): void;
}

const VISIBLE_FIELDS = ['email'] as const;

function describeLinkFailure(failure: ApiFailure): FailureDescription {
  const description = describeFailure(failure, VISIBLE_FIELDS);
  const mailUnavailable = failure.kind === 'response' && failure.code === 'mail_unavailable';
  return mailUnavailable
    ? { ...description, generalMessages: [...description.generalMessages, ASK_ADMIN_FOR_LINK] }
    : description;
}

const ForgotPasswordForm = ({ headingLevel, initialEmail, onBack }: ForgotPasswordFormProps) => {
  const client = useApiClient();
  const noticeRef = useRef<HTMLParagraphElement>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordValues>({
    criteriaMode: 'all',
    defaultValues: { email: initialEmail },
  });
  const { waiting, show } = useSubmitFailure(setError, VISIBLE_FIELDS);

  useEffect(() => {
    if (sentTo === null) setFocus('email');
    else noticeRef.current?.focus();
  }, [sentTo, setFocus]);

  const submit = useGuardedSubmit(async ({ email }: ForgotPasswordValues) => {
    const result = await requestResetLink(client, email);
    if (result.ok) setSentTo(email);
    else show(describeLinkFailure(result.failure));
  });

  if (sentTo !== null) {
    return (
      <div className="form-stack">
        <AccessHeading level={headingLevel}>Recuperá tu contraseña</AccessHeading>
        <p ref={noticeRef} className="access-notice" role="status" tabIndex={-1}>
          {RESET_LINK_SENT}
        </p>
        <div className="form-actions">
          <button className="button secondary" type="button" onClick={() => onBack(sentTo)}>
            Volver al ingreso
          </button>
        </div>
      </div>
    );
  }

  return (
    <form className="form-stack" noValidate onSubmit={(event) => void handleSubmit(submit)(event)}>
      <AccessHeading level={headingLevel}>Recuperá tu contraseña</AccessHeading>
      <ServerError
        messages={messagesOf(errors.root?.serverError)}
        takeFocus={errors.email === undefined}
      />
      <TextField
        label="Email"
        type="email"
        autoComplete="email"
        required
        registration={register('email', { required: REQUIRED })}
        messages={messagesOf(errors.email)}
      />
      <SubmitButton
        label="Mandarme el enlace"
        busyLabel="Mandando…"
        busy={isSubmitting}
        waiting={waiting}
      />
      <button type="button" className="text-button" onClick={() => onBack(getValues('email'))}>
        Volver al ingreso
      </button>
    </form>
  );
};

export default ForgotPasswordForm;
