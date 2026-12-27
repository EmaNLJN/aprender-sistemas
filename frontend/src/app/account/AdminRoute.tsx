import type { ReactNode } from 'react';
import { useStore } from 'zustand';
import { isAdmin, sessionStore } from '../../entities/session';
import { AdminPage } from '../../pages/admin';

interface AdminRouteProps {
  // What the address shows to everybody else.
  readonly withoutRole: ReactNode;
  onClose(): void;
}

// The session can change with the page open: nobody but an admin keeps seeing the accounts.
const AdminRoute = ({ withoutRole, onClose }: AdminRouteProps) => {
  const mayAdminister = useStore(sessionStore, (state) => isAdmin(state.user));
  return mayAdminister ? <AdminPage initialSection="accounts" onClose={onClose} /> : withoutRole;
};

export default AdminRoute;
