import type { ReactNode, Ref } from 'react';
import SkipLink from './SkipLink';

interface ShellProps {
  readonly sidebar: ReactNode;
  readonly languageSwitch: ReactNode;
  readonly sessionStatus: ReactNode;
  readonly accountEntryRef: Ref<HTMLDivElement>;
  readonly noticesRef: Ref<HTMLDivElement>;
  readonly children: ReactNode;
}

// The regions without children stay empty for real: the CSS hides them with :empty.
const Shell = ({
  sidebar,
  languageSwitch,
  sessionStatus,
  accountEntryRef,
  noticesRef,
  children,
}: ShellProps) => (
  <>
    <SkipLink />
    <div className="app-shell">
      {sidebar}
      <div className="workspace">
        <header className="topbar">
          <span className="topbar-label">APRENDER ES CONSTRUIR</span>
          <div className="topbar-actions">
            {languageSwitch}
            <div className="account-entry" id="account-entry" ref={accountEntryRef}></div>
          </div>
        </header>
        <div className="session-status" id="session-status" tabIndex={-1}>
          {sessionStatus}
        </div>
        <div className="content-copy-notice" id="content-copy-notice"></div>
        <div className="sync-notices" id="sync-notices" aria-live="polite" ref={noticesRef}></div>
        <main id="main" tabIndex={-1}>
          {children}
        </main>
        <footer className="main-footer">
          <span>Hecho para la curiosidad, no para correr.</span>
          <span>Recursos revisados · 02 OCT 2026</span>
        </footer>
      </div>
    </div>
  </>
);

export default Shell;
