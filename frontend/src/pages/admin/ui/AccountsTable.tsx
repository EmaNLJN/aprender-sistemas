import { formatLocalDateTime } from '../../../shared/lib/format-local-date-time';
import { ROLE_LABELS, STATUS_LABELS } from '../model/labels';
import type { AdminUser } from '../model/types';
import { ACTION_SLOTS, actionsFor, userActionTexts, type UserAction } from '../model/user-actions';

interface AccountsTableProps {
  readonly titleId: string;
  readonly users: readonly AdminUser[];
  readonly ownId: number;
  readonly busy: boolean;
  readonly mailAvailable: boolean;
  onAction(action: UserAction, user: AdminUser, opener: HTMLButtonElement): void;
  onUsage(user: AdminUser, opener: HTMLButtonElement): void;
}

const AccountsTable = ({
  titleId,
  users,
  ownId,
  busy,
  mailAvailable,
  onAction,
  onUsage,
}: AccountsTableProps) => (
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
          <th scope="col">Nombre</th>
          <th scope="col">Email</th>
          <th scope="col">Rol</th>
          <th scope="col">Estado</th>
          <th scope="col">Alta</th>
          <th scope="col">Uso</th>
          <th scope="col">Acciones</th>
        </tr>
      </thead>
      <tbody>
        {users.map((user) => {
          const actions = actionsFor(user, ownId, mailAvailable);
          return (
            <tr key={user.id}>
              <th scope="row">
                {user.name}
                {user.id === ownId ? ' (vos)' : null}
              </th>
              <td>
                {user.email}
                {user.emailVerified ? null : <span className="admin-mark">Sin verificar</span>}
              </td>
              <td>{ROLE_LABELS[user.role]}</td>
              <td>{STATUS_LABELS[user.status]}</td>
              <td>{formatLocalDateTime(user.createdAt)}</td>
              <td>
                {user.status === 'deleting' ? null : (
                  <button
                    type="button"
                    className="button secondary small"
                    aria-disabled={busy}
                    onClick={(event) => {
                      if (!busy) onUsage(user, event.currentTarget);
                    }}
                  >
                    Ver el uso de {user.name}
                  </button>
                )}
              </td>
              <td>
                {actions.length === 0 ? null : (
                  <div
                    className="admin-row-actions"
                    role="group"
                    aria-label={`Acciones sobre ${user.name}`}
                  >
                    {actions.map((action, index) => (
                      <button
                        key={ACTION_SLOTS[index]}
                        type="button"
                        className="button secondary small"
                        aria-disabled={busy}
                        onClick={(event) => {
                          if (!busy) onAction(action, user, event.currentTarget);
                        }}
                      >
                        {userActionTexts(action, user).button}
                      </button>
                    ))}
                  </div>
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
);

export default AccountsTable;
