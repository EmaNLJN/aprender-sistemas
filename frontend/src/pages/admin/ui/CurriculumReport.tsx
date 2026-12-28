import { useMemo } from 'react';
import { filterNote, hasFilters, type CurriculumTable } from '../model/curriculum-filters';
import { ORDER_OPTIONS, sortExercises, type ExerciseOrder } from '../model/exercise-order';
import {
  EMPTY_FILTERED,
  EMPTY_PERIOD,
  OUTCOME_KEYS,
  SOURCE_CURRENT,
  SOURCE_HISTORY,
  SOURCES_HELP,
} from '../model/usage-labels';
import type {
  CurriculumFilters,
  CurriculumStats,
  ExerciseStats,
  Stats,
} from '../model/usage-types';
import AggregateNotes from './AggregateNotes';
import { useContentTitles } from './content-titles-context';
import {
  CATALOG_COLUMNS,
  MARK_COLUMNS,
  catalogHeader,
  catalogKey,
  exerciseColumns,
  exerciseHeader,
  markHeader,
  quizColumns,
  quizHeader,
  workshopColumns,
  workshopHeader,
  worldColumns,
  worldHeader,
  type OpenExercise,
} from './curriculum-columns';
import FilterSelect from './FilterSelect';
import StatsTable from './StatsTable';

interface CurriculumReportProps {
  readonly stats: Stats<CurriculumStats>;
  readonly filters: CurriculumFilters;
  readonly order: ExerciseOrder;
  readonly busy: boolean;
  onOrder(order: ExerciseOrder): void;
  readonly onOpen: OpenExercise;
}

const CURRENT = `Fuente: ${SOURCE_CURRENT}.`;
const EXERCISES_SOURCE = `Fuente: ${SOURCE_CURRENT} (empezaron, resueltos, mediana de intentos, ayuda y predicción) e ${SOURCE_HISTORY} (intentos). El período sólo cambia los intentos.`;

function attemptedSomething(exercises: readonly ExerciseStats[]): boolean {
  return exercises.some(({ attempts, operations, importedAttempts }) => {
    const outcomes = OUTCOME_KEYS.reduce((sum, key) => sum + attempts[key], 0);
    return outcomes + operations.infraError + operations.canceled + importedAttempts > 0;
  });
}

function noteOf(table: CurriculumTable, filters: CurriculumFilters, source: string): string {
  const filtered = filterNote(table, filters);
  return filtered === undefined ? source : `${filtered} ${source}`;
}

const CurriculumReport = ({
  stats,
  filters,
  order,
  busy,
  onOrder,
  onOpen,
}: CurriculumReportProps) => {
  const titles = useContentTitles();
  const { data, period, generatedAt } = stats;
  const exercises = useMemo(() => sortExercises(data.exercises, order), [data.exercises, order]);
  return (
    <div className="usage-report" aria-busy={busy}>
      <AggregateNotes period={period} generatedAt={generatedAt} withGranularity={false} />
      {attemptedSomething(data.exercises) ? null : (
        <p>{hasFilters(filters) ? EMPTY_FILTERED : EMPTY_PERIOD}</p>
      )}
      <p className="usage-help">{SOURCES_HELP}</p>
      <StatsTable
        title="Catálogos"
        note={noteOf('catalogs', filters, CURRENT)}
        rows={data.catalogs}
        rowKey={catalogKey}
        rowHeader={catalogHeader(data.catalogs)}
        columns={CATALOG_COLUMNS}
        busy={busy}
      />
      <div className="admin-filters">
        <FilterSelect
          label="Ordenar por"
          value={order}
          options={ORDER_OPTIONS}
          onChange={onOrder}
        />
      </div>
      <StatsTable
        title="Ejercicios"
        note={noteOf('exercises', filters, EXERCISES_SOURCE)}
        rows={exercises}
        rowKey={(exercise) => exercise.exerciseId}
        rowHeader={exerciseHeader(titles)}
        columns={exerciseColumns(titles, busy, onOpen)}
        busy={busy}
      />
      <StatsTable
        title="Mundos de la campaña"
        note={noteOf('worlds', filters, CURRENT)}
        rows={data.worlds}
        rowKey={(world) => world.worldId}
        rowHeader={worldHeader(titles)}
        columns={worldColumns(titles)}
        busy={busy}
      />
      <StatsTable
        title="Talleres de Sistemas"
        note={noteOf('workshops', filters, CURRENT)}
        rows={data.workshops}
        rowKey={(workshop) => `${workshop.workshopId}-${workshop.language}`}
        rowHeader={workshopHeader(titles)}
        columns={workshopColumns(titles)}
        busy={busy}
      />
      <StatsTable
        title="Recorrido"
        note={noteOf('route', filters, CURRENT)}
        rows={data.route.marks}
        rowKey={(mark) => `${mark.kind}-${mark.itemKey}`}
        rowHeader={markHeader(titles)}
        columns={MARK_COLUMNS}
        busy={busy}
      />
      <StatsTable
        title="Preguntas del recorrido"
        note={noteOf('route', filters, CURRENT)}
        rows={data.route.quiz}
        rowKey={(quiz) => quiz.stepId}
        rowHeader={quizHeader(titles)}
        columns={quizColumns(titles)}
        busy={busy}
      />
    </div>
  );
};

export default CurriculumReport;
