import { useForm } from 'react-hook-form';
import { useApiClient, type ApiFailure } from '../../../shared/api/http';
import { reloadDocument } from '../../../shared/lib/reload-document';
import {
  PasswordField,
  ServerError,
  messagesOf,
  showFailure,
  useGuardedSubmit,
  useRetryCountdown,
} from '../../../shared/ui/form';
import { confirmPassword } from '../api/admin-endpoints';
import { reactionTo } from '../model/react-to-failure';

interface PasswordValues {
  password: string;
}

interface PasswordStepProps {
  readonly adminId: number;
  onConfirmed(): Promise<void>;
  onCancel(): void;
  onSignedOut(): void;
}

const WRONG_PASSWORD = 'La contraseña no es correcta.';
const REQUIRED = 'Completá este campo.';

function isWrongPassword(failure: ApiFailure): boolean {
  return failure.kind === 'response' && failure.code === 'auth_failed';
}

const PasswordStep = ({ adminId, onConfirmed, onCancel, onSignedOut }: PasswordStepProps) => {
  const client = useApiClient();
  const countdown = useRetryCountdown();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<PasswordValues>({ criteriaMode: 'all', defaultValues: { password: '' } });

  const submit = useGuardedSubmit(async ({ password }: PasswordValues) => {
    const outcome = await confirmPassword(client, adminId, password);
    if (outcome.ok) {
      await onConfirmed();
      return;
    }
    if (isWrongPassword(outcome.failure)) {
      setError('password', { type: 'server', message: WRONG_PASSWORD }, { shouldFocus: true });
      return;
    }
    const reaction = reactionTo(outcome.failure, '');
    if (reaction.kind === 'sign-in') return onSignedOut();
    if (reaction.kind === 'reload') return reloadDocument();
    showFailure(setError, reaction.description, []);
    if (reaction.description.retryAfterSeconds !== null)
      countdown.start(reaction.description.retryAfterSeconds);
  });

  return (
    <form className="form-stack" noValidate onSubmit={(event) => void handleSubmit(submit)(event)}>
      <ServerError
        messages={messagesOf(errors.root?.serverError)}
        takeFocus={errors.password === undefined}
      />
      <PasswordField
        label="Tu contraseña"
        autoComplete="current-password"
        hint="Durante 15 minutos no te la vamos a volver a pedir."
        registration={register('password', { required: REQUIRED })}
        messages={messagesOf(errors.password)}
      />
      <div className="dialog-actions">
        <button
          type="button"
          className="button secondary"
          disabled={isSubmitting}
          onClick={onCancel}
        >
          Cancelar
        </button>
        <button type="submit" className="button" disabled={isSubmitting || countdown.waiting}>
          {isSubmitting ? 'Confirmando…' : 'Confirmar'}
        </button>
      </div>
    </form>
  );
};

export default PasswordStep;
