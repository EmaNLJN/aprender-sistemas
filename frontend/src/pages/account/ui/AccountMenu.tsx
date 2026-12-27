import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useStore } from 'zustand';
import { isAdmin, selectReadyAccount, sessionStore } from '../../../entities/session';
import AccountDialog from './AccountDialog';
import AccountEntry from './AccountEntry';
import SignOutFlow from './SignOutFlow';

interface AccountMenuProps {
  readonly entryHost: HTMLElement;
  reloadDocument(): void;
}

const AccountMenu = ({ entryHost, reloadDocument }: AccountMenuProps) => {
  const account = useStore(sessionStore, selectReadyAccount);
  const [open, setOpen] = useState(false);
  const entryRef = useRef<HTMLButtonElement>(null);
  if (account === null) return null;
  const close = (): void => {
    setOpen(false);
    entryRef.current?.focus();
  };
  return (
    <SignOutFlow
      userId={account.id}
      reloadDocument={reloadDocument}
      onFailed={() => setOpen(true)}
      focusWithoutButton={() => entryRef.current?.focus()}
    >
      {createPortal(
        <AccountEntry ref={entryRef} expanded={open} onOpen={() => setOpen(true)} />,
        entryHost,
      )}
      {open ? (
        <AccountDialog
          account={account}
          administers={isAdmin(account)}
          onClose={close}
          reloadDocument={reloadDocument}
        />
      ) : null}
    </SignOutFlow>
  );
};

export default AccountMenu;
