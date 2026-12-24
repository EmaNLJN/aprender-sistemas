import type { FunctionComponent } from 'react';

import type { AccountDeletion } from '../model/delete-own-account';

interface DeleteAccountFormProps {
  onDeleted(deletion: AccountDeletion): void;
}

const DeleteAccountForm: FunctionComponent<DeleteAccountFormProps> = () => {
  throw new Error('not implemented');
};

export default DeleteAccountForm;
