import { useId, useState } from 'react';
import { useAccountContext } from '../model/account-context';
import type { AccountDeletion } from '../model/delete-own-account';
import AccountResult from './AccountResult';
import AccountSubdialog from './AccountSubdialog';
import {
  DELETION_NOT_RESET,
  DELETION_STARTED,
  DELETION_TITLE,
  DELETION_UNKNOWN,
  DELETION_WARNING,
} from './account-texts';
import DeleteAccountForm from './DeleteAccountForm';

interface DeleteAccountDialogProps {
  onClose(): void;
}

function resultMessage(deletion: AccountDeletion): string {
  if (deletion.kind === 'unknown') return DELETION_UNKNOWN;
  return deletion.message ?? DELETION_STARTED;
}

const DeleteAccountDialog = ({ onClose }: DeleteAccountDialogProps) => {
  const { reloadDocument } = useAccountContext();
  const [deletion, setDeletion] = useState<AccountDeletion | null>(null);
  const [sending, setSending] = useState(false);
  const warningId = useId();
  const notResetId = useId();
  if (deletion !== null) {
    const leave = (): void => void deletion.copyForgotten.then(reloadDocument);
    return (
      <AccountSubdialog title={DELETION_TITLE} onClose={leave}>
        <AccountResult
          message={resultMessage(deletion)}
          actionLabel={deletion.kind === 'unknown' ? 'Recargar' : 'Entendido'}
          onAction={leave}
        />
      </AccountSubdialog>
    );
  }
  return (
    <AccountSubdialog
      title={DELETION_TITLE}
      describedBy={`${warningId} ${notResetId}`}
      busy={sending}
      onClose={onClose}
    >
      <p id={warningId}>{DELETION_WARNING}</p>
      <p id={notResetId}>{DELETION_NOT_RESET}</p>
      <DeleteAccountForm onSendingChange={setSending} onDeleted={setDeletion} />
    </AccountSubdialog>
  );
};

export default DeleteAccountDialog;
