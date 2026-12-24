import { formatLocalDateTime } from '../../../shared/lib/format-local-date-time';
import { ROLE_LABELS } from '../model/labels';
import type { AdminInvitation } from '../model/types';

export type InvitationAction = 'resend' | 'revoke';

interface InvitationsTableProps {
  readonly titleId: string;
  readonly invitations: readonly AdminInvitation[];
  readonly busy: boolean;
  onAction(action: InvitationAction, invitation: AdminInvitation, opener: HTMLButtonElement): void;
}

function expiry({ expired, expiresAt }: AdminInvitation): string {
  return expired ? 'Vencida' : formatLocalDateTime(expiresAt);
}

const InvitationsTable = ({ titleId, invitations, busy, onAction }: InvitationsTableProps) => (
  <div
    className="admin-table-scroll"
    role="region"
    tabIndex={0}
    aria-labelledby={titleId}
    aria-busy={busy}
  >
    <table aria-labelledby={titleId}>
      <thead>
        <tr>
          <th scope="col">Email</th>
          <th scope="col">Rol</th>
          <th scope="col">Vence</th>
          <th scope="col">Creada por</th>
          <th scope="col">Acciones</th>
        </tr>
      </thead>
      <tbody>
        {invitations.map((invitation) => (
          <tr key={invitation.id}>
            <th scope="row">{invitation.email}</th>
            <td>
              {ROLE_LABELS[invitation.role]}
              {invitation.role === 'admin' && !invitation.expired ? (
                <span className="admin-mark">Admin pendiente</span>
              ) : null}
            </td>
            <td>{expiry(invitation)}</td>
            <td>
              {invitation.invitedBy ?? 'Consola o cuenta borrada'} ·{' '}
              {formatLocalDateTime(invitation.createdAt)}
            </td>
            <td>
              <div className="admin-row-actions">
                <button
                  type="button"
                  className="button secondary small"
                  aria-disabled={busy}
                  onClick={(event) => {
                    if (!busy) onAction('resend', invitation, event.currentTarget);
                  }}
                >
                  Reenviar la invitación de {invitation.email}
                </button>
                <button
                  type="button"
                  className="button secondary small"
                  aria-disabled={busy}
                  onClick={(event) => {
                    if (!busy) onAction('revoke', invitation, event.currentTarget);
                  }}
                >
                  Revocar la invitación de {invitation.email}
                </button>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

export default InvitationsTable;
