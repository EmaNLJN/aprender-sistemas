import { useLayoutEffect, useRef } from 'react';
import type { AdministrationProps } from '../../pages/account';
import { AdminPage } from '../../pages/admin';

const AdminDialog = ({ onClose }: AdministrationProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const element = dialogRef.current;
    if (element !== null && !element.open) element.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="admin-dialog"
      aria-label="Administración"
      onClose={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <AdminPage initialSection="accounts" onClose={() => dialogRef.current?.close()} />
    </dialog>
  );
};

export default AdminDialog;
