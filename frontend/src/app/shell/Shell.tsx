import type { ReactNode, Ref } from 'react';
import type { Route } from '../../shared/config/url-grammar';
import SkipLink from './SkipLink';

interface ShellProps {
  readonly view: Route | null;
  readonly topBar: ReactNode;
  readonly sessionStatus: ReactNode;
  readonly progressSummary: ReactNode;
  readonly noticesRef: Ref<HTMLDivElement>;
  readonly children: ReactNode;
}

// The view gives the sky its colours. The regions without children stay empty for real: the CSS hides
// them with :empty.
const Shell = ({
  view,
  topBar,
  sessionStatus,
  progressSummary,
  noticesRef,
  children,
}: ShellProps) => (
  <>
    <SkipLink />
    <div className="app-shell" data-view={view ?? undefined}>
      {topBar}
      <div className="session-status" id="session-status" tabIndex={-1}>
        {sessionStatus}
      </div>
      <div className="content-copy-notice" id="content-copy-notice"></div>
      <div className="sync-notices" id="sync-notices" aria-live="polite" ref={noticesRef}></div>
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      <footer className="main-footer">
        {progressSummary}
        <p className="footer-lines">
          <span>Hecho para la curiosidad, no para correr.</span>
          <span>Recursos revisados · 02 OCT 2026</span>
        </p>
      </footer>
    </div>
  </>
);

export default Shell;
