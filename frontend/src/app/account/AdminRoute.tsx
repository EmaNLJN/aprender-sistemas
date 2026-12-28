import type { ReactNode } from 'react';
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

const NOT_LOADED = [
  'No pudimos abrir la administración. Revisá tu conexión y recargá la página: puede que el taller se haya actualizado.',
];

// The session can change with the page open: nobody but an admin keeps seeing the accounts.
const AdminRoute = ({ withoutRole, loadPage, onClose }: AdminRouteProps) => {
  const mayAdminister = useStore(sessionStore, (state) => isAdmin(state.user));
  const page = useAdminCode(mayAdminister, loadPage);
  if (!mayAdminister) return withoutRole;
  if (page.kind === 'loading') {
    return (
      <p className="admin-page" role="status">
        Cargando la administración…
      </p>
    );
  }
  if (page.kind === 'failed') {
    return (
      <div className="admin-page">
        {/* A browser may remember a file that failed, so asking again is not enough. */}
        <ServerError messages={NOT_LOADED} takeFocus>
          <button type="button" className="button secondary" onClick={reloadDocument}>
            Recargar
          </button>
        </ServerError>
      </div>
    );
  }
  const { AdminPage, ContentTitlesProvider } = page.code;
  return (
    <ContentTitlesProvider source={getContent}>
      <AdminPage initialSection="accounts" onClose={onClose} />
    </ContentTitlesProvider>
  );
};

export default AdminRoute;
