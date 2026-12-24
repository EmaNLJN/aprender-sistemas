import type { FunctionComponent } from 'react';
import type { AdminSection } from '../model/types';

interface AdminPageProps {
  readonly initialSection: AdminSection;
  onClose(): void;
}

const AdminPage: FunctionComponent<AdminPageProps> = () => {
  throw new Error('not implemented');
};

export default AdminPage;
