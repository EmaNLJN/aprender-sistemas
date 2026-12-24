import type { Ref } from 'react';
import type { ImportOutcome } from '../model/import-question-view';
import ImportReportSummary from './ImportReportSummary';
import { ASKED_AGAIN, UNDERSTOOD } from './local-progress-texts';

interface ImportOutcomeViewProps {
  readonly outcome: ImportOutcome;
  readonly regionRef: Ref<HTMLDivElement>;
  readonly quiet: boolean;
  onDone(): void;
}

const ImportOutcomeView = ({ outcome, regionRef, quiet, onDone }: ImportOutcomeViewProps) => (
  <>
    {outcome.kind === 'report' ? (
      <div ref={regionRef} className="import-report" role="status" tabIndex={-1}>
        <ImportReportSummary report={outcome.report} />
      </div>
    ) : (
      <div
        ref={regionRef}
        className="form-server-error"
        role={quiet ? 'status' : 'alert'}
        tabIndex={-1}
      >
        <p>{outcome.notice}</p>
        <p>{ASKED_AGAIN}</p>
      </div>
    )}
    <div className="dialog-actions">
      <button type="button" className="button dark" onClick={onDone}>
        {UNDERSTOOD}
      </button>
    </div>
  </>
);

export default ImportOutcomeView;
