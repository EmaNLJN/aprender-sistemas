import type { FunctionComponent, ReactNode } from 'react';

interface AccountSubdialogProps {
  readonly title: string;
  readonly children: ReactNode;
  onClose(): void;
}

const AccountSubdialog: FunctionComponent<AccountSubdialogProps> = () => {
  throw new Error('not implemented');
};

export default AccountSubdialog;
