import { useState } from 'react';
import { createPortal } from 'react-dom';
import { downloadBlob } from '../../../shared/lib/download-file';
import ChangePasswordDialog from './ChangePasswordDialog';
import DeleteAccountDialog from './DeleteAccountDialog';
import DownloadDataDialog from './DownloadDataDialog';

type AccountAction = 'password' | 'data' | 'deletion';

const AccountActions = () => {
  const [open, setOpen] = useState<AccountAction | null>(null);
  const close = (): void => setOpen(null);
  return (
    <div className="account-actions">
      <button type="button" className="text-button" onClick={() => setOpen('password')}>
        Cambiar la contraseña
      </button>
      <button type="button" className="text-button" onClick={() => setOpen('data')}>
        Descargar mis datos
      </button>
      <button type="button" className="text-button" onClick={() => setOpen('deletion')}>
        Borrar mi cuenta
      </button>
      {open === 'password'
        ? createPortal(<ChangePasswordDialog onClose={close} />, document.body)
        : null}
      {open === 'data'
        ? createPortal(<DownloadDataDialog save={downloadBlob} onClose={close} />, document.body)
        : null}
      {open === 'deletion'
        ? createPortal(<DeleteAccountDialog onClose={close} />, document.body)
        : null}
    </div>
  );
};

export default AccountActions;
