import { useRef, useState, type ComponentType } from 'react';
import { createPortal } from 'react-dom';
import { useStore } from 'zustand';
import { isAdmin, selectReadyAccount, sessionStore } from '../../../entities/session';
import AccountDialog from './AccountDialog';
import AccountEntry from './AccountEntry';
import SignOutFlow from './SignOutFlow';

export interface AdministrationProps {
  onClose(): void;
}

type Panel = 'account' | 'administration' | null;

interface AccountMenuProps {
  readonly entryHost: HTMLElement;
  readonly administration?: ComponentType<AdministrationProps>;
  reloadDocument(): void;
}

const AccountMenu = ({
  entryHost,
  administration: Administration,
  reloadDocument,
}: AccountMenuProps) => {
  const account = useStore(sessionStore, selectReadyAccount);
  const [panel, setPanel] = useState<Panel>(null);
  const entryRef = useRef<HTMLButtonElement>(null);
  if (account === null) return null;
  const close = (): void => {
    setPanel(null);
    entryRef.current?.focus();
  };
  const mayAdminister = Administration !== undefined && isAdmin(account);
  const shownPanel = panel === 'administration' && !mayAdminister ? null : panel;
  const administer = mayAdminister ? () => setPanel('administration') : undefined;
  return (
    <SignOutFlow
      userId={account.id}
      reloadDocument={reloadDocument}
      onFailed={() => setPanel('account')}
      focusWithoutButton={() => entryRef.current?.focus()}
    >
      {createPortal(
        <AccountEntry
          ref={entryRef}
          expanded={shownPanel !== null}
          onOpen={() => setPanel('account')}
        />,
        entryHost,
      )}
      {shownPanel === 'account' ? (
        <AccountDialog
          account={account}
          onClose={close}
          onAdminister={administer}
          reloadDocument={reloadDocument}
        />
      ) : null}
      {shownPanel === 'administration' && Administration !== undefined ? (
        <Administration onClose={close} />
      ) : null}
    </SignOutFlow>
  );
};

export default AccountMenu;
