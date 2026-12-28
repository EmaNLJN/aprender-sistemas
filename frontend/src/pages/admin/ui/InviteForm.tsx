import { useId, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useStore } from 'zustand';
import { sessionStore, type AccountRole } from '../../../entities/session';
import { mayHaveHappened, useApiClient, type ApiFailure } from '../../../shared/api/http';
import {
  messagesOf,
  showFailure,
  useRetryCountdown,
  type FailureDescription,
} from '../../../shared/ui/form';
import { invite } from '../api/admin-endpoints';
import { checkEmailCount, emailMessages, isEmailsField, splitEmails } from '../model/emails';
import { MAYBE_INVITED } from '../model/link-texts';
import { NO_MAIL_YET, selectMailAvailable } from '../model/mail';
import { reactionTo } from '../model/react-to-failure';
import type { AdminOutcome, Delivery, InviteEntry } from '../model/types';
import DeliveryField from './DeliveryField';
import EmailsField from './EmailsField';
import FailureNotice from './FailureNotice';

interface InviteValues {
  emails: string;
  role: AccountRole;
  delivery: Delivery;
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

function valuesAfter(
  { role, delivery }: InviteValues,
  entries: readonly InviteEntry[],
): InviteValues {
  const stopped = entries.filter(({ result }) => result === 'rate_limited');
  return {
    emails: stopped.map(({ email }) => email).join('\n'),
    role: stopped.length === 0 ? 'student' : role,
    delivery,
  };
}

const InviteForm = ({ adminId, onSend }: InviteFormProps) => {
  const client = useApiClient();
  const mailAvailable = useStore(sessionStore, selectMailAvailable);
  const countdown = useRetryCountdown();
  const headingId = useId();
  const roleId = useId();
  const submitButtonRef = useRef<HTMLButtonElement>(null);
  const [failure, setFailure] = useState<FailureDescription | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<InviteValues>({
    criteriaMode: 'all',
    defaultValues: { emails: '', role: 'student', delivery: 'email' },
  });

  const submit = (values: InviteValues): void => {
    setFailure(null);
    const { role, delivery } = values;
    const sent = splitEmails(values.emails);
    const send: SendInvitations = async () => {
      const invited = await invite(client, adminId, sent, role, mailAvailable ? delivery : 'link');
      if (invited.ok) reset(valuesAfter(values, invited.value));
      return invited;
    };
    const reportFailure = (failure: ApiFailure): void => {
      const reaction = reactionTo(failure, '', emailFieldsOf(failure));
      if (reaction.kind !== 'show') return;
      const { description } = reaction;
      const fieldMessages = { emails: emailMessages(description.fieldMessages, sent) };
      const inTheField = { ...description, fieldMessages, generalMessages: [] };
      showFailure(setError, inTheField, VISIBLE_FIELDS);
      const lost = mayHaveHappened(failure) ? [MAYBE_INVITED] : [];
      setFailure({ ...description, generalMessages: [...description.generalMessages, ...lost] });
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
      {mailAvailable ? null : <p className="form-hint">{NO_MAIL_YET}</p>}
      <FailureNotice failure={failure} takeFocus={errors.emails === undefined} />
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
      {mailAvailable ? <DeliveryField registration={register('delivery')} /> : null}
      {failure?.offerReload === true ? null : (
        <div className="form-actions">
          <button
            ref={submitButtonRef}
            type="submit"
            className="button"
            disabled={countdown.waiting}
          >
            Crear las invitaciones
          </button>
        </div>
      )}
    </form>
  );
};

export default InviteForm;
