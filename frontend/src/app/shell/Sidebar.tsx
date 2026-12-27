import type { ReactNode } from 'react';
import type { Route } from '../../shared/config/url-grammar';
import type { MenuCounts } from './menu-counts';
import NavigationMenu from './NavigationMenu';
import type { RouteSummary } from './shell-state';

interface SidebarProps {
  readonly view: Route | null;
  readonly counts: MenuCounts;
  readonly summary: RouteSummary | null;
  readonly accountStatus: ReactNode;
  onExport(): void;
}

const RouteProgress = ({ summary }: { readonly summary: RouteSummary }) => (
  <>
    <div className="sidebar-progress">
      <div className="small-label">
        RECORRIDO GUIADO · <span id="sidebar-language">{summary.language.toUpperCase()}</span>
      </div>
      <div className="progress-caption">
        <strong id="sidebar-completed">{`${summary.done} de ${summary.total}`}</strong>
        <span id="sidebar-percent">{`${summary.percent}%`}</span>
      </div>
      <progress
        id="sidebar-progress"
        value={summary.done}
        max={summary.total}
        aria-label="Pasos completados"
      />
    </div>
    <div className="save-status">
      <span className="status-dot" aria-hidden="true"></span>
      <span id="save-label">
        {summary.keptInBrowser ? 'Guardado en este navegador' : 'Exportá para conservar tu avance'}
      </span>
    </div>
  </>
);

const Sidebar = ({ view, counts, summary, accountStatus, onExport }: SidebarProps) => (
  <aside className="sidebar">
    <a className="brand" href="#recorrido" aria-label="Taller, inicio">
      <span className="brand-mark" aria-hidden="true">
        [t]
      </span>{' '}
      taller<span className="brand-dot">.</span>
    </a>
    <p className="sidebar-tagline">
      Un poco cada día.
      <br />
      Más profundo cada vez.
    </p>
    <NavigationMenu current={view} counts={counts} />
    <div className="sidebar-bottom">
      {summary !== null && <RouteProgress summary={summary} />}
      <div id="account-status">{accountStatus}</div>
      <button className="text-button export-button" id="export-progress" onClick={onExport}>
        Exportar mi progreso <span aria-hidden="true">↗</span>
      </button>
      <p className="sidebar-footnote">A tu ritmo. Sin rachas que mantener.</p>
    </div>
  </aside>
);

export default Sidebar;
