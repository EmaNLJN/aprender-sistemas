import type { StatsRequest } from '../lib/use-stats-request';
import { PERIOD_FIELDS, isRejectionOf } from '../model/stats-failure';
import { UPDATING } from '../model/usage-labels';
import StatsFailure from './StatsFailure';

interface RequestStateProps<T> {
  readonly request: StatsRequest<T>;
  readonly lead: string;
  readonly loadingText: string;
  readonly notFoundMessage?: string;
  readonly fields?: readonly string[];
}

const RequestState = <T,>({
  request,
  lead,
  loadingText,
  notFoundMessage,
  fields = PERIOD_FIELDS,
}: RequestStateProps<T>) => {
  if (request.failure !== null) {
    if (isRejectionOf(request.failure, fields)) return null;
    return (
      <StatsFailure
        failure={request.failure}
        lead={lead}
        notFoundMessage={notFoundMessage}
        waiting={request.waiting}
        onRetry={request.reload}
      />
    );
  }
  if (!request.loading) return null;
  return (
    <p className="usage-loading" role="status">
      {request.data === null ? loadingText : UPDATING}
    </p>
  );
};

export default RequestState;
