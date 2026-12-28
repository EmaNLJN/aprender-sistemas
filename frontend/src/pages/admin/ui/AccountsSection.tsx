import { useCallback, useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useForm } from 'react-hook-form';
import { useStore } from 'zustand';
import { sessionStore } from '../../../entities/session';
import { useApiClient, type ApiFailure } from '../../../shared/api/http';
import { TextField, messagesOf } from '../../../shared/ui/form';
import { changeUser, deleteUser, listUsers, sendPasswordReset } from '../api/admin-endpoints';
import usePagedList from '../lib/use-paged-list';
import { ROLE_FILTER, STATUS_FILTER } from '../model/labels';
import { RECOVERY_BY_CONSOLE, selectMailAvailable } from '../model/mail';
import { ACCOUNT_GONE, staleList } from '../model/react-to-failure';
import type { ActionResult, AdminUser, UserQuery } from '../model/types';
import {
  DELETE_ACKNOWLEDGEMENT,
  changeFor,
  userActionTexts,
  type UserAction,
} from '../model/user-actions';
import AccountsTable from './AccountsTable';
import AccountUsage from './AccountUsage';
import ActionDialog from './ActionDialog';
import FilterSelect from './FilterSelect';
import ListView, { type ListTexts } from './ListView';
import useActionDialog from './use-action-dialog';

interface AccountsSectionProps {
  readonly ownId: number;
}

interface SearchValues {
  q: string;
}

interface OpenedUsage {
  readonly user: AdminUser;
  readonly opener: HTMLButtonElement;
}

const EVERY_ACCOUNT: UserQuery = { page: 1, q: '', role: '', status: '' };
const SEARCH_TOO_LONG = 'La búsqueda puede tener hasta 80 caracteres.';
const DONE: ActionResult = { kind: 'done' };
const TEXTS: ListTexts = {
  loading: 'Cargando las cuentas…',
  failed: 'No pudimos cargar las cuentas.',
  empty: 'No hay cuentas con esa búsqueda o esos filtros.',
  noun: { one: 'cuenta', many: 'cuentas' },
};

const AccountsSection = ({ ownId }: AccountsSectionProps) => {
  const client = useApiClient();
  const mailAvailable = useStore(sessionStore, selectMailAvailable);
  const titleId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [notice, setNotice] = useState('');
  const [usage, setUsage] = useState<OpenedUsage | null>(null);
  const load = useCallback(
    (query: UserQuery, signal: AbortSignal) => listUsers(client, query, signal),
    [client],
  );
  const list = usePagedList(load, EVERY_ACCOUNT, ownId);
  const actions = useActionDialog(ownId, titleRef, setNotice);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SearchValues>({ defaultValues: { q: '' } });

  const failed = (failure: ApiFailure): ActionResult => {
    if (staleList(failure)) list.reload();
    return { kind: 'failed', failure };
  };

  const perform = async (
    action: UserAction,
    user: AdminUser,
    done: string,
  ): Promise<ActionResult> => {
    if (action === 'delete') {
      const outcome = await deleteUser(client, ownId, user.id);
      if (!outcome.ok) return failed(outcome.failure);
      list.replace({ ...user, status: outcome.value.status });
      setNotice(outcome.value.message);
      return DONE;
    }
    if (action === 'reset-password') {
      const outcome = await sendPasswordReset(client, ownId, user.id);
      if (!outcome.ok) return failed(outcome.failure);
      setNotice(done);
      return DONE;
    }
    const outcome = await changeUser(client, ownId, user.id, changeFor(action));
    if (!outcome.ok) return failed(outcome.failure);
    list.replace(outcome.value);
    setNotice(done);
    return DONE;
  };

  const confirm = (action: UserAction, user: AdminUser, opener: HTMLButtonElement): void => {
    const texts = userActionTexts(action, user);
    const acknowledgement = action === 'delete' ? DELETE_ACKNOWLEDGEMENT : undefined;
    const confirmation = {
      body: texts.body,
      confirmLabel: texts.confirm,
      pendingLabel: texts.pending,
      acknowledgement,
    };
    actions.open(
      {
        start: { kind: 'confirm', title: texts.title, confirmation },
        notFoundMessage: ACCOUNT_GONE,
        withoutMail: RECOVERY_BY_CONSOLE,
        send: () => perform(action, user, texts.done),
      },
      opener,
    );
  };

  const back = (stale: boolean): void => {
    const opener = usage?.opener;
    // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- the list has to be shown before its button takes the focus
    flushSync(() => setUsage(null));
    if (stale) list.reload();
    opener?.focus();
  };

  const clear = (): void => {
    reset();
    list.search(EVERY_ACCOUNT);
  };

  return (
    <div className="admin-section">
      <div className="admin-section" hidden={usage !== null}>
        <form
          className="admin-filters"
          role="search"
          noValidate
          onSubmit={(event) =>
            void handleSubmit(({ q }) => list.search({ ...list.query, q, page: 1 }))(event)
          }
        >
          <TextField
            label="Buscar por nombre o email"
            autoComplete="off"
            registration={register('q', { maxLength: { value: 80, message: SEARCH_TOO_LONG } })}
            messages={messagesOf(errors.q)}
          />
          <button type="submit" className="button secondary">
            Buscar
          </button>
        </form>
        <div className="admin-filters">
          <FilterSelect
            label="Rol"
            value={list.query.role}
            options={ROLE_FILTER}
            onChange={(role) => list.search({ ...list.query, role, page: 1 })}
          />
          <FilterSelect
            label="Estado"
            value={list.query.status}
            options={STATUS_FILTER}
            onChange={(status) => list.search({ ...list.query, status, page: 1 })}
          />
        </div>
        <p className="admin-notice" role="status">
          {notice}
        </p>
        <h3 id={titleId} ref={titleRef} tabIndex={-1}>
          Cuentas del taller, por nombre
        </h3>
        <ListView list={list} texts={TEXTS} titleRef={titleRef} onClear={clear}>
          {(users) => (
            <AccountsTable
              titleId={titleId}
              users={users}
              ownId={ownId}
              busy={list.loading}
              mailAvailable={mailAvailable}
              onAction={confirm}
              onUsage={(user, opener) => setUsage({ user, opener })}
            />
          )}
        </ListView>
      </div>
      {usage === null ? null : (
        <AccountUsage
          ownId={ownId}
          userId={usage.user.id}
          name={usage.user.name}
          backLabel="Volver a Cuentas"
          onBack={back}
        />
      )}
      {actions.dialog === null ? null : (
        <ActionDialog
          adminId={ownId}
          start={actions.dialog.start}
          notFoundMessage={actions.dialog.notFoundMessage}
          withoutMail={actions.dialog.withoutMail}
          send={actions.dialog.send}
          onFinish={actions.finish}
        />
      )}
    </div>
  );
};

export default AccountsSection;
