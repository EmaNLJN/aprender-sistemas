import { useId, useRef } from 'react';
import { useForm } from 'react-hook-form';
import type { AccountRole } from '../../../entities/session';
import { useApiClient, type ApiFailure } from '../../../shared/api/http';
import { ServerError, messagesOf, showFailure, useRetryCountdown } from '../../../shared/ui/form';
import { invite } from '../api/admin-endpoints';
import { checkEmailCount, emailMessages, isEmailsField, splitEmails } from '../model/emails';
import { reactionTo } from '../model/react-to-failure';
import type { AdminOutcome, InviteEntry } from '../model/types';
import EmailsField from './EmailsField';

interface InviteValues {
  emails: string;
  role: AccountRole;
}

export type SendInvitations = () => Promise<AdminOutcome<readonly InviteEntry[]>>;

export interface Batch {
  send: SendInvitations;
  reportFailure(failure: ApiFailure): void;
}

interface InviteFormProps {
  readonly adminId: number;
  onSend(batch: Batch, opener: HTMLElement | null): void;
}

const VISIBLE_FIELDS = ['emails'] as const;

function emailFieldsOf(failure: ApiFailure): string[] {
  return failure.kind === 'response' ? Object.keys(failure.fieldErrors).filter(isEmailsField) : [];
}

const InviteForm = ({ adminId, onSend }: InviteFormProps) => {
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
    formState: { errors },
  } = useForm<InviteValues>({
    criteriaMode: 'all',
    defaultValues: { emails: '', role: 'student' },
  });

  const submit = ({ emails, role }: InviteValues): void => {
    const sent = splitEmails(emails);
    const send: SendInvitations = async () => {
      const invited = await invite(client, adminId, sent, role);
      if (invited.ok) reset();
      return invited;
    };
    const reportFailure = (failure: ApiFailure): void => {
      const reaction = reactionTo(failure, '', emailFieldsOf(failure));
      if (reaction.kind !== 'show') return;
      const { description } = reaction;
      const fieldMessages = { emails: emailMessages(description.fieldMessages, sent) };
      showFailure(setError, { ...description, fieldMessages }, VISIBLE_FIELDS);
      if (description.retryAfterSeconds !== null) countdown.start(description.retryAfterSeconds);
    };
    onSend({ send, reportFailure }, submitButtonRef.current);
  };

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
        <button ref={submitButtonRef} type="submit" className="button" disabled={countdown.waiting}>
          Crear las invitaciones
        </button>
      </div>
    </form>
  );
};

export default InviteForm;
