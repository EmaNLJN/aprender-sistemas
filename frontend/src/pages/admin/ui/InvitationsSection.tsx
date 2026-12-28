import { useCallback, useId, useRef, useState } from 'react';
import { useStore } from 'zustand';
import { sessionStore } from '../../../entities/session';
import { mayHaveHappened, useApiClient, type ApiFailure } from '../../../shared/api/http';
import {
  listInvitations,
  resendByEmail,
  resendInvitation,
  revokeInvitation,
} from '../api/admin-endpoints';
import usePagedList from '../lib/use-paged-list';
import { invitationTexts, type InvitationAction } from '../model/invitation-texts';
import { ROLE_FILTER, STATE_FILTER } from '../model/labels';
import { RECOVERY_BY_CONSOLE, resentByEmailNotice, selectMailAvailable } from '../model/mail';
import { INVITATION_GONE, staleList } from '../model/react-to-failure';
import type { ActionResult, AdminInvitation, InvitationQuery } from '../model/types';
import ActionDialog from './ActionDialog';
import FilterSelect from './FilterSelect';
import InvitationsTable from './InvitationsTable';
import InviteForm, { type Batch } from './InviteForm';
import ListView, { type ListTexts } from './ListView';
import useActionDialog from './use-action-dialog';

interface InvitationsSectionProps {
  readonly ownId: number;
}

const EVERY_INVITATION: InvitationQuery = { page: 1, role: '', state: '' };
const INVITE_TITLE = 'Crear las invitaciones';
const TEXTS: ListTexts = {
  loading: 'Cargando las invitaciones…',
  failed: 'No pudimos cargar las invitaciones.',
  empty: 'No hay invitaciones con esos filtros.',
  noun: { one: 'invitación', many: 'invitaciones' },
};

const InvitationsSection = ({ ownId }: InvitationsSectionProps) => {
  const client = useApiClient();
  const mailAvailable = useStore(sessionStore, selectMailAvailable);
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

  const mailAgain = async (invitation: AdminInvitation): Promise<ActionResult> => {
    const outcome = await resendByEmail(client, ownId, invitation.id);
    if (!outcome.ok) return failed(outcome.failure);
    list.reload();
    setNotice(resentByEmailNotice(outcome.value.email));
    return { kind: 'done' };
  };

  const revoke = async (invitation: AdminInvitation): Promise<ActionResult> => {
    const outcome = await revokeInvitation(client, ownId, invitation.id);
    if (!outcome.ok) return failed(outcome.failure);
    list.remove(invitation.id);
    list.reload();
    setNotice(`Revocamos la invitación de ${invitation.email}.`);
    return { kind: 'done' };
  };

  const sendFor = (
    action: InvitationAction,
    invitation: AdminInvitation,
  ): Promise<ActionResult> => {
    switch (action) {
      case 'resend':
      case 'to-link':
        return resend(invitation);
      case 'resend-by-email':
        return mailAgain(invitation);
      case 'revoke':
        return revoke(invitation);
    }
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
        send: () => sendFor(action, invitation),
      },
      opener,
    );
  };

  const sendBatch = (batch: Batch, opener: HTMLElement | null): void => {
    const send = async (): Promise<ActionResult> => {
      const outcome = await batch.send();
      if (!outcome.ok) return { kind: 'failed', failure: outcome.failure };
      list.reload();
      return { kind: 'links', entries: outcome.value };
    };
    const handBack = (failure: ApiFailure): void => {
      if (mayHaveHappened(failure)) list.reload();
      batch.reportFailure(failure);
    };
    actions.open(
      {
        start: {
          kind: 'send',
          title: INVITE_TITLE,
          pendingLabel: 'Creando…',
          handBack,
        },
        notFoundMessage: '',
        send,
      },
      opener,
    );
  };

  return (
    <div className="admin-section">
      <InviteForm adminId={ownId} onSend={sendBatch} />
      {mailAvailable ? null : <p className="form-hint">{RECOVERY_BY_CONSOLE}</p>}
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
      <ListView
        list={list}
        texts={TEXTS}
        titleRef={titleRef}
        onClear={() => list.search(EVERY_INVITATION)}
      >
        {(invitations) => (
          <InvitationsTable
            titleId={titleId}
            invitations={invitations}
            busy={list.loading}
            mailAvailable={mailAvailable}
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
