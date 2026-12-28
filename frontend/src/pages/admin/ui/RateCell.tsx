import { NO_DATA, rateView } from '../model/usage-format';
import { NO_DATA_NAME, SMALL_SAMPLE_MARK } from '../model/usage-labels';

interface RateCellProps {
  readonly numerator: number;
  readonly n: number;
  readonly sample?: number;
  readonly label: string;
}

const RateCell = ({ numerator, n, sample, label }: RateCellProps) => {
  const view = rateView(numerator, n, sample);
  if (view.kind === 'none') {
    return (
      <span role="img" aria-label={NO_DATA_NAME}>
        {NO_DATA}
      </span>
    );
  }
  return (
    <span className="usage-rate">
      <span>{view.text}</span>
      {view.kind === 'small' ? (
        <span className="admin-mark">{SMALL_SAMPLE_MARK}</span>
      ) : (
        <meter min={0} max={view.max} value={view.value} aria-label={`${label}: ${view.text}`} />
      )}
    </span>
  );
};

export default RateCell;
