import { useId, useRef } from 'react';
import { useForm } from 'react-hook-form';
import type { AccountRole } from '../../../entities/session';
import { useApiClient, type ApiFailure } from '../../../shared/api/http';
import { reloadDocument } from '../../../shared/lib/reload-document';
import {
  ServerError,
  messagesOf,
  showFailure,
  useGuardedSubmit,
  useRetryCountdown,
} from '../../../shared/ui/form';
import { invite } from '../api/admin-endpoints';
import { checkEmailCount, emailMessages, isEmailsField, splitEmails } from '../model/emails';
import { needsPassword, reactionTo } from '../model/react-to-failure';
import type { AdminOutcome, InviteEntry } from '../model/types';
import EmailsField from './EmailsField';

interface InviteValues {
  emails: string;
  role: AccountRole;
}

export type SendInvitations = () => Promise<AdminOutcome<readonly InviteEntry[]>>;

interface InviteFormProps {
  readonly adminId: number;
  onInvited(entries: readonly InviteEntry[], opener: HTMLElement | null): void;
  onPasswordRequired(retry: SendInvitations, opener: HTMLElement | null): void;
  onSignedOut(): void;
}

const VISIBLE_FIELDS = ['emails'] as const;

function emailFieldsOf(failure: ApiFailure): string[] {
  return failure.kind === 'response' ? Object.keys(failure.fieldErrors).filter(isEmailsField) : [];
}

const InviteForm = ({ adminId, onInvited, onPasswordRequired, onSignedOut }: InviteFormProps) => {
  const client = useApiClient();
  const countdown = useRetryCountdown();
  const headingId = useId();
  const roleId = useId();
  const submitButtonRef = useRef<HTMLButtonElement>(null);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<InviteValues>({
    criteriaMode: 'all',
    defaultValues: { emails: '', role: 'student' },
  });

  const submit = useGuardedSubmit(async ({ emails, role }: InviteValues) => {
    const sent = splitEmails(emails);
    const send: SendInvitations = async () => {
      const invited = await invite(client, adminId, sent, role);
      if (invited.ok) reset();
      return invited;
    };
    const outcome = await send();
    if (outcome.ok) return onInvited(outcome.value, submitButtonRef.current);
    if (needsPassword(outcome.failure)) return onPasswordRequired(send, submitButtonRef.current);
    const reaction = reactionTo(outcome.failure, '', emailFieldsOf(outcome.failure));
    if (reaction.kind === 'sign-in') return onSignedOut();
    if (reaction.kind === 'reload') return reloadDocument();
    const { description } = reaction;
    const fieldMessages = { emails: emailMessages(description.fieldMessages, sent) };
    showFailure(setError, { ...description, fieldMessages }, VISIBLE_FIELDS);
    if (description.retryAfterSeconds !== null) countdown.start(description.retryAfterSeconds);
  });

  return (
    <form
      className="form-stack"
      aria-labelledby={headingId}
      noValidate
      onSubmit={(event) => void handleSubmit(submit)(event)}
    >
      <h3 id={headingId}>Invitar</h3>
      <p className="form-hint">
        El taller todavía no manda correos: copiá cada enlace y entregáselo a su persona.
      </p>
      <ServerError
        messages={messagesOf(errors.root?.serverError)}
        takeFocus={errors.emails === undefined}
      />
      <EmailsField
        registration={register('emails', { validate: checkEmailCount })}
        messages={messagesOf(errors.emails)}
      />
      <div className="form-field">
        <label className="field-label" htmlFor={roleId}>
          Rol
        </label>
        <select
          id={roleId}
          className="form-input"
          aria-describedby={`${roleId}-hint`}
          {...register('role')}
        >
          <option value="student">Alumno</option>
          <option value="admin">Admin</option>
        </select>
        <p id={`${roleId}-hint`} className="form-hint">
          Una invitación de admin vence a las 48 horas; la de un alumno, a los 7 días.
        </p>
      </div>
      <div className="form-actions">
        <button
          ref={submitButtonRef}
          type="submit"
          className="button"
          disabled={isSubmitting || countdown.waiting}
        >
          {isSubmitting ? 'Creando…' : 'Crear las invitaciones'}
        </button>
      </div>
    </form>
  );
};

export default InviteForm;
