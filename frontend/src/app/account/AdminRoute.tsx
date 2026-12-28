import { useEffect, useRef, type ReactNode } from 'react';
import { useStore } from 'zustand';
import { isAdmin, sessionStore } from '../../entities/session';
import { reloadDocument } from '../../shared/lib/reload-document';
import { ServerError } from '../../shared/ui/form';
import { getContent } from '../content/content';
import useAdminCode, { type LoadAdminCode } from './use-admin-code';

interface AdminRouteProps {
  // What the address shows to everybody else.
  readonly withoutRole: ReactNode;
  readonly loadPage?: LoadAdminCode;
  onClose(): void;
}

const FAILURES = {
  gone: {
    text: 'No pudimos abrir la administración. Recargá la página: puede que el taller se haya actualizado.',
    button: 'Recargar',
  },
  // Without a connection a reload would leave the workshop, and with it what was not sent.
  unreachable: {
    text: 'No pudimos abrir la administración. Revisá tu conexión y volvé a intentar.',
    button: 'Reintentar',
  },
} as const;

const Loading = () => {
  const textRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    textRef.current?.focus();
  }, []);

  return (
    <p ref={textRef} className="admin-page" role="status" tabIndex={-1}>
      Cargando la administración…
    </p>
  );
};

// The session can change with the page open: nobody but an admin keeps seeing the accounts.
const AdminRoute = ({ withoutRole, loadPage, onClose }: AdminRouteProps) => {
  const mayAdminister = useStore(sessionStore, (state) => isAdmin(state.user));
  const { state, retry } = useAdminCode(mayAdminister, loadPage);
  if (!mayAdminister) return withoutRole;
  if (state.kind === 'loading') return <Loading />;
  if (state.kind !== 'ready') {
    const { text, button } = FAILURES[state.kind];
    return (
      <div className="admin-page">
        <ServerError messages={[text]} takeFocus={state.takesFocus}>
          <button
            type="button"
            className="button secondary"
            onClick={state.kind === 'gone' ? reloadDocument : retry}
          >
            {button}
          </button>
        </ServerError>
      </div>
    );
  }
  const { AdminPage, ContentTitlesProvider } = state.code;
  return (
    <ContentTitlesProvider source={getContent}>
      <AdminPage initialSection="accounts" takesFocus={state.takesFocus} onClose={onClose} />
    </ContentTitlesProvider>
  );
};

export default AdminRoute;
