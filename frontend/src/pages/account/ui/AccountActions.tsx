import { useState } from 'react';
import { createPortal } from 'react-dom';
import ChangePasswordDialog from './ChangePasswordDialog';

type AccountAction = 'password';

const AccountActions = () => {
  const [open, setOpen] = useState<AccountAction | null>(null);
  const close = (): void => setOpen(null);
  return (
    <div className="account-actions">
      <button type="button" className="text-button" onClick={() => setOpen('password')}>
        Cambiar la contraseña
      </button>
      {open === 'password'
        ? createPortal(<ChangePasswordDialog onClose={close} />, document.body)
        : null}
    </div>
  );
};

export default AccountActions;
