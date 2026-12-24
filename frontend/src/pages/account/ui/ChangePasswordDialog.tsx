import { useState } from 'react';
import AccountResult from './AccountResult';
import AccountSubdialog from './AccountSubdialog';
import { PASSWORD_CHANGED, PASSWORD_TITLE } from './account-texts';
import ChangePasswordForm from './ChangePasswordForm';

interface ChangePasswordDialogProps {
  onClose(): void;
}

const ChangePasswordDialog = ({ onClose }: ChangePasswordDialogProps) => {
  const [changed, setChanged] = useState(false);
  const [sending, setSending] = useState(false);
  return (
    <AccountSubdialog title={PASSWORD_TITLE} busy={sending} onClose={onClose}>
      {changed ? (
        <AccountResult message={PASSWORD_CHANGED} actionLabel="Listo" onAction={onClose} />
      ) : (
        <ChangePasswordForm onSendingChange={setSending} onChanged={() => setChanged(true)} />
      )}
    </AccountSubdialog>
  );
};

export default ChangePasswordDialog;
