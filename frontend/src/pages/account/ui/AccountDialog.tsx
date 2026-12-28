import { useId, useLayoutEffect, useRef, useState } from 'react';
import { PrivacyNoticeDialog } from '../../../entities/privacy-notice';
import type { PublishedUser } from '../../../entities/session';
import { ADMIN_HREF } from '../../../shared/config/url-grammar';
import { AccountContext } from '../model/account-context';
import AccountActions from './AccountActions';
import SharedComputerSection from './SharedComputerSection';
import SignOutSection from './SignOutSection';

interface AccountDialogProps {
  readonly account: PublishedUser;
  onClose(): void;
  readonly administers: boolean;
  reloadDocument(): void;
}

const AccountDialog = ({ account, administers, onClose, reloadDocument }: AccountDialogProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [privacyOpen, setPrivacyOpen] = useState(false);
  // Before the effects of its content: a failed sign-out reopens it and its error takes the focus.
  useLayoutEffect(() => {
    const element = dialogRef.current;
    if (element !== null && !element.open) element.showModal();
  }, []);
  return (
    <>
      <dialog
        ref={dialogRef}
        className="account-dialog form-dialog"
        aria-labelledby={titleId}
        onClose={onClose}
      >
        <div className="dialog-content">
          <h2 id={titleId}>Tu cuenta</h2>
          <p className="account-identity">
            {account.name} · {account.email}
          </p>
          <div className="account-links">
            <button type="button" className="text-button" onClick={() => setPrivacyOpen(true)}>
              Aviso de privacidad
            </button>
            {administers ? (
              <a className="text-button" href={ADMIN_HREF} onClick={onClose}>
                Administrar el taller
              </a>
            ) : null}
          </div>
          <AccountContext value={{ account, reloadDocument }}>
            <AccountActions />
          </AccountContext>
          <SignOutSection />
          <SharedComputerSection />
          <div className="dialog-actions">
            <button
              type="button"
              className="button secondary"
              onClick={() => dialogRef.current?.close()}
            >
              Volver al taller
            </button>
          </div>
        </div>
      </dialog>
      {privacyOpen ? <PrivacyNoticeDialog onClose={() => setPrivacyOpen(false)} /> : null}
    </>
  );
};

export default AccountDialog;
