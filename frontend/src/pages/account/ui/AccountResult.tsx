import type { FunctionComponent } from 'react';

interface AccountResultProps {
  readonly message: string;
  readonly actionLabel: string;
  onAction(): void;
}

const AccountResult: FunctionComponent<AccountResultProps> = () => {
  throw new Error('not implemented');
};

export default AccountResult;
