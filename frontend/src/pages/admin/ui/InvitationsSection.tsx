import { useCallback, useId, useRef, useState } from 'react';
import { useApiClient, type ApiFailure } from '../../../shared/api/http';
import { invitationTexts } from '../model/invitation-texts';
import { resendInvitation, listInvitations, revokeInvitation } from '../api/admin-endpoints';
import { signInAgain } from '../lib/recover-session';
import usePagedList from '../lib/use-paged-list';
import { ROLE_FILTER, STATE_FILTER } from '../model/labels';
import { INVITATION_GONE, staleList } from '../model/react-to-failure';
import type { ActionResult, AdminInvitation, InvitationQuery, InviteEntry } from '../model/types';
import ActionDialog from './ActionDialog';
import FilterSelect from './FilterSelect';
import InvitationsTable, { type InvitationAction } from './InvitationsTable';
import InviteForm, { type SendInvitations } from './InviteForm';
import ListView, { type ListTexts } from './ListView';
import useActionDialog from './use-action-dialog';

interface InvitationsSectionProps {
  readonly ownId: number;
}

const EVERY_INVITATION: InvitationQuery = { page: 1, role: '', state: '' };
const INVITE_TITLE = 'Crear las invitaciones';
const RECOVERY_HINT =
  'Para recuperar el acceso de alguien, generá el enlace con la consola del taller (taller:password-reset-link).';
const TEXTS: ListTexts = {
  loading: 'Cargando las invitaciones…',
  failed: 'No pudimos cargar las invitaciones.',
  empty: 'No hay invitaciones con esos filtros.',
  noun: { one: 'invitación', many: 'invitaciones' },
};

const InvitationsSection = ({ ownId }: InvitationsSectionProps) => {
  const client = useApiClient();
  const titleId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [notice, setNotice] = useState('');
  const load = useCallback(
    (query: InvitationQuery, signal: AbortSignal) => listInvitations(client, query, signal),
    [client],
  );
  const list = usePagedList(load, EVERY_INVITATION, ownId);
  const actions = useActionDialog(ownId, titleRef, setNotice);

  const failed = (failure: ApiFailure): ActionResult => {
    if (staleList(failure)) list.reload();
    return { kind: 'failed', failure };
  };

  const resend = async (invitation: AdminInvitation): Promise<ActionResult> => {
    const outcome = await resendInvitation(client, ownId, invitation.id);
    if (!outcome.ok) return failed(outcome.failure);
    list.reload();
    return {
      kind: 'links',
      entries: [{ email: outcome.value.email, result: 'resent', link: outcome.value }],
    };
  };

  const revoke = async (invitation: AdminInvitation): Promise<ActionResult> => {
    const outcome = await revokeInvitation(client, ownId, invitation.id);
    if (!outcome.ok) return failed(outcome.failure);
    list.remove(invitation.id);
    list.reload();
    setNotice(`Revocamos la invitación de ${invitation.email}.`);
    return { kind: 'done' };
  };

  const confirm = (
    action: InvitationAction,
    invitation: AdminInvitation,
    opener: HTMLButtonElement,
  ): void => {
    const texts = invitationTexts(action, invitation.email);
    const confirmation = {
      body: [texts.body],
      confirmLabel: texts.confirm,
      pendingLabel: texts.pending,
    };
    actions.open(
      {
        start: { kind: 'confirm', title: texts.title, confirmation },
        notFoundMessage: INVITATION_GONE,
        send: () => (action === 'resend' ? resend(invitation) : revoke(invitation)),
      },
      opener,
    );
  };

  const showEntries = (entries: readonly InviteEntry[], opener: HTMLElement | null): void => {
    list.reload();
    const start = { kind: 'links', title: INVITE_TITLE, entries } as const;
    actions.open(
      { start, notFoundMessage: '', send: () => Promise.resolve({ kind: 'done' }) },
      opener,
    );
  };

  const askPassword = (retry: SendInvitations, opener: HTMLElement | null): void => {
    const send = async (): Promise<ActionResult> => {
      const outcome = await retry();
      if (!outcome.ok) return { kind: 'failed', failure: outcome.failure };
      list.reload();
      return { kind: 'links', entries: outcome.value };
    };
    actions.open(
      { start: { kind: 'password', title: INVITE_TITLE }, notFoundMessage: '', send },
      opener,
    );
  };

  return (
    <div className="admin-section">
      <InviteForm
        adminId={ownId}
        onInvited={showEntries}
        onPasswordRequired={askPassword}
        onSignedOut={() => void signInAgain(ownId)}
      />
      <p className="form-hint">{RECOVERY_HINT}</p>
      <p className="admin-notice" role="status">
        {notice}
      </p>
      <h3 id={titleId} ref={titleRef} tabIndex={-1}>
        Invitaciones
      </h3>
      <div className="admin-filters">
        <FilterSelect
          label="Rol"
          value={list.query.role}
          options={ROLE_FILTER}
          onChange={(role) => list.search({ ...list.query, role, page: 1 })}
        />
        <FilterSelect
          label="Estado"
          value={list.query.state}
          options={STATE_FILTER}
          onChange={(state) => list.search({ ...list.query, state, page: 1 })}
        />
      </div>
      <ListView list={list} texts={TEXTS} onClear={() => list.search(EVERY_INVITATION)}>
        {(invitations) => (
          <InvitationsTable
            titleId={titleId}
            invitations={invitations}
            busy={list.loading}
            onAction={confirm}
          />
        )}
      </ListView>
      {actions.dialog === null ? null : (
        <ActionDialog
          adminId={ownId}
          start={actions.dialog.start}
          notFoundMessage={actions.dialog.notFoundMessage}
          send={actions.dialog.send}
          onFinish={actions.finish}
        />
      )}
    </div>
  );
};

export default InvitationsSection;
