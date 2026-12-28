import { formatLocalDateTime } from '../../../shared/lib/format-local-date-time';
import {
  invitationActionsFor,
  invitationTexts,
  type InvitationAction,
} from '../model/invitation-texts';
import { ROLE_LABELS } from '../model/labels';
import { mailStatusText } from '../model/mail';
import type { AdminInvitation } from '../model/types';

interface InvitationsTableProps {
  readonly titleId: string;
  readonly invitations: readonly AdminInvitation[];
  readonly busy: boolean;
  readonly mailAvailable: boolean;
  onAction(action: InvitationAction, invitation: AdminInvitation, opener: HTMLButtonElement): void;
}

function expiry({ expired, expiresAt }: AdminInvitation): string {
  return expired ? 'Vencida' : formatLocalDateTime(expiresAt);
}

const InvitationsTable = ({
  titleId,
  invitations,
  busy,
  mailAvailable,
  onAction,
}: InvitationsTableProps) => (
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
        {invitations.map((invitation) => {
          const mailStatus = mailStatusText(invitation, mailAvailable);
          return (
            <tr key={invitation.id}>
              <th scope="row">
                {invitation.email}
                {mailStatus === null ? null : <span className="admin-mark">{mailStatus}</span>}
              </th>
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
                  {invitationActionsFor(mailAvailable).map((action) => (
                    <button
                      key={action}
                      type="button"
                      className="button secondary small"
                      aria-disabled={busy}
                      onClick={(event) => {
                        if (!busy) onAction(action, invitation, event.currentTarget);
                      }}
                    >
                      {invitationTexts(action, invitation.email).button}
                    </button>
                  ))}
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
);

export default InvitationsTable;
