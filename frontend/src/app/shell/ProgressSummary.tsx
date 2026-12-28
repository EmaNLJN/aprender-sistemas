import type { ReactNode } from 'react';
import type { RouteSummary } from './shell-state';

interface ProgressSummaryProps {
  readonly summary: RouteSummary | null;
  readonly accountStatus: ReactNode;
  onExport(): void;
}

const LANGUAGE_NAME = { rust: 'Rust', go: 'Go' } as const;

const RouteProgress = ({ summary }: { readonly summary: RouteSummary }) => (
  <>
    <div className="route-progress">
      <p className="progress-caption">
        <span id="progress-language">{`Tu recorrido de ${LANGUAGE_NAME[summary.language]}`}</span>
        <strong id="progress-completed">{`${summary.done} de ${summary.total}`}</strong>
      </p>
      <progress
        id="route-progress"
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

const ProgressSummary = ({ summary, accountStatus, onExport }: ProgressSummaryProps) => (
  <div className="progress-summary">
    {summary !== null && <RouteProgress summary={summary} />}
    <div id="account-status">{accountStatus}</div>
    <button className="text-button export-button" id="export-progress" onClick={onExport}>
      Exportar mi progreso
    </button>
  </div>
);

export default ProgressSummary;
