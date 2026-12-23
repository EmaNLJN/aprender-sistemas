import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useApiClient, type ApiFailure } from '../../../shared/api/http';
import {
  ServerError,
  describeFailure,
  messagesOf,
  useGuardedSubmit,
  useSubmitFailure,
  SubmitButton,
} from '../../../shared/ui/form';
import { resetPassword } from '../api/access-endpoints';
import AccessHeading from './AccessHeading';
import NewPasswordFields, {
  confirmationRules,
  newPasswordRules,
  type NewPasswordValues,
} from './NewPasswordFields';
import { ASK_NEW_LINK } from './access-texts';

interface ResetPasswordFormProps {
  readonly token: string;
  readonly email: string;
  readonly headingLevel: 1 | 2;
  onDone(email: string): void;
  onGoToSignIn(): void;
}

const VISIBLE_FIELDS = ['password', 'password_confirmation'] as const;

function tokenRejected(failure: ApiFailure): boolean {
  return failure.kind === 'response' && 'token' in failure.fieldErrors;
}

const ResetPasswordForm = ({
  token,
  email,
  headingLevel,
  onDone,
  onGoToSignIn,
}: ResetPasswordFormProps) => {
  const client = useApiClient();
  const [linkRejected, setLinkRejected] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<NewPasswordValues>({
    criteriaMode: 'all',
    defaultValues: { password: '', password_confirmation: '' },
  });
  const { waiting, show } = useSubmitFailure(setError, VISIBLE_FIELDS);

  useEffect(() => {
    setFocus('password');
  }, [setFocus]);

  const submit = useGuardedSubmit(async (values: NewPasswordValues) => {
    const result = await resetPassword(client, { token, email, ...values });
    if (result.ok) {
      onDone(email);
      return;
    }
    const described = describeFailure(result.failure, VISIBLE_FIELDS);
    const rejected = tokenRejected(result.failure);
    setLinkRejected(rejected);
    const description = rejected
      ? { ...described, generalMessages: [...described.generalMessages, ASK_NEW_LINK] }
      : described;
    show(description);
  });

  const fieldHasError = VISIBLE_FIELDS.some((field) => errors[field] !== undefined);
  return (
    <form className="form-stack" noValidate onSubmit={(event) => void handleSubmit(submit)(event)}>
      <AccessHeading level={headingLevel}>Elegí una contraseña nueva</AccessHeading>
      <p>Para {email}.</p>
      <ServerError messages={messagesOf(errors.root?.serverError)} takeFocus={!fieldHasError}>
        {linkRejected ? (
          <button className="button secondary" type="button" onClick={onGoToSignIn}>
            Ir al ingreso
          </button>
        ) : null}
      </ServerError>
      <NewPasswordFields
        password={{
          label: 'Contraseña nueva',
          registration: register('password', newPasswordRules),
          messages: messagesOf(errors.password),
        }}
        confirmation={{
          label: 'Repetí la contraseña nueva',
          registration: register('password_confirmation', confirmationRules),
          messages: messagesOf(errors.password_confirmation),
        }}
      />
      <SubmitButton
        label="Cambiar la contraseña"
        busyLabel="Cambiando la contraseña…"
        busy={isSubmitting}
        waiting={waiting}
      />
    </form>
  );
};

export default ResetPasswordForm;
