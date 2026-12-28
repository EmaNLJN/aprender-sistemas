import type { ApiFailure } from '../../../shared/api/http';
import { describeStatsFailure } from '../model/stats-failure';
import FailureNotice from './FailureNotice';

interface StatsFailureProps {
  readonly failure: ApiFailure;
  readonly lead: string;
  readonly notFoundMessage?: string;
  readonly waiting: boolean;
  onRetry(): void;
}

const StatsFailure = ({ failure, lead, notFoundMessage, waiting, onRetry }: StatsFailureProps) => (
  <FailureNotice
    failure={describeStatsFailure(failure, notFoundMessage ?? lead)}
    lead={lead}
    takeFocus={false}
  >
    <button type="button" className="button secondary" disabled={waiting} onClick={onRetry}>
      Reintentar
    </button>
  </FailureNotice>
);

export default StatsFailure;
