import { useId } from 'react';
import {
  helpText,
  predictionText,
  solvedText,
  visibleRows,
  type GridFilter,
} from '../model/account-usage';
import type { ContentTitles } from '../model/content-titles';
import { NO_DATA, formatCount, formatInstant } from '../model/usage-format';
import {
  CONFIDENCE_LABELS,
  EXERCISE_STATE_LABELS,
  GRID_FILTERS,
  SOURCE_CURRENT,
  outcomeLabel,
} from '../model/usage-labels';
import type { ExerciseProgressRow } from '../model/usage-types';
import { useContentTitles } from './content-titles-context';
import FilterSelect from './FilterSelect';
import { named } from './named';
import StatsTable, { type StatsColumn } from './StatsTable';

interface ExerciseGridProps {
  readonly rows: readonly ExerciseProgressRow[];
  readonly shown: GridFilter;
  readonly busy: boolean;
  onShow(shown: GridFilter): void;
}

function lastAttempt(row: ExerciseProgressRow): string {
  const when = formatInstant(row.lastAttemptAt);
  return row.lastOutcome === null ? when : `${when} · ${outcomeLabel(row.lastOutcome)}`;
}

function header(titles: ContentTitles): StatsColumn<ExerciseProgressRow> {
  return {
    header: 'Ejercicio',
    cell: (row) => named(titles.exercise(row.exerciseId), row.exerciseId),
  };
}

const COLUMNS: readonly StatsColumn<ExerciseProgressRow>[] = [
  { header: 'Estado', cell: (row) => EXERCISE_STATE_LABELS[row.state] },
  { header: 'Resuelto', cell: solvedText },
  { header: 'Intentos', cell: (row) => formatCount(row.attemptCount) },
  { header: 'Último intento', cell: lastAttempt },
  { header: 'Ayuda', cell: helpText },
  {
    header: 'Predicción',
    cell: (row) => predictionText(row.predictionAnswered, row.predictionCorrect),
  },
  {
    header: 'Autoevaluación',
    cell: (row) => (row.confidence === null ? NO_DATA : CONFIDENCE_LABELS[row.confidence]),
  },
  { header: 'Próximo repaso', cell: (row) => formatInstant(row.reviewDueAt) },
];

const ExerciseGrid = ({ rows, shown, busy, onShow }: ExerciseGridProps) => {
  const titles = useContentTitles();
  const titleId = useId();
  return (
    <div className="usage-block">
      <h4 id={titleId}>Ejercicios</h4>
      <div className="admin-filters">
        <FilterSelect
          label="Mostrar"
          value={shown}
          options={GRID_FILTERS}
          onChange={(filter) => onShow(filter)}
        />
      </div>
      <StatsTable
        title="Ejercicios"
        headingId={titleId}
        note={`Fuente: ${SOURCE_CURRENT}.`}
        rows={visibleRows(rows, shown)}
        rowKey={(row) => row.exerciseId}
        rowHeader={header(titles)}
        columns={COLUMNS}
        busy={busy}
      />
    </div>
  );
};

export default ExerciseGrid;
