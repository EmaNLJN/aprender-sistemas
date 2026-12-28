import { formatLocalDateTime } from '../../../shared/lib/format-local-date-time';
import { periodSentence } from '../model/period';
import { RECALCULATION, WHO_COUNTS } from '../model/usage-labels';
import type { PeriodMeta } from '../model/usage-types';

interface AggregateNotesProps {
  readonly period: PeriodMeta;
  readonly generatedAt: string;
  readonly withGranularity: boolean;
}

const AggregateNotes = ({ period, generatedAt, withGranularity }: AggregateNotesProps) => (
  <div className="usage-notes">
    <p>{periodSentence(period, withGranularity)}</p>
    <p>{`Calculado el ${formatLocalDateTime(generatedAt)}. ${RECALCULATION}`}</p>
    <p>{WHO_COUNTS}</p>
  </div>
);

export default AggregateNotes;
