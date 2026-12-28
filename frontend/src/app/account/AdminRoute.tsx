import type { ReactNode } from 'react';
import { useStore } from 'zustand';
import { isAdmin, sessionStore } from '../../entities/session';
import { AdminPage, ContentTitlesProvider } from '../../pages/admin';
import { getContent } from '../content/content';

interface AdminRouteProps {
  // What the address shows to everybody else.
  readonly withoutRole: ReactNode;
  onClose(): void;
}

// The session can change with the page open: nobody but an admin keeps seeing the accounts.
const AdminRoute = ({ withoutRole, onClose }: AdminRouteProps) => {
  const mayAdminister = useStore(sessionStore, (state) => isAdmin(state.user));
  if (!mayAdminister) return withoutRole;
  return (
    <ContentTitlesProvider source={getContent}>
      <AdminPage initialSection="accounts" onClose={onClose} />
    </ContentTitlesProvider>
  );
};

export default AdminRoute;
