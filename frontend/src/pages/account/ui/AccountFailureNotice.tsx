import type { FunctionComponent } from 'react';

interface AccountFailureNoticeProps {
  readonly messages: readonly string[];
  readonly takeFocus: boolean;
  readonly offerReload: boolean;
  onReload(): void;
}

const AccountFailureNotice: FunctionComponent<AccountFailureNoticeProps> = () => {
  throw new Error('not implemented');
};

export default AccountFailureNotice;
