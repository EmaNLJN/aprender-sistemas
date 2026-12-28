import { useCallback, useState } from 'react';
import { flushSync } from 'react-dom';
import { useApiClient } from '../../../shared/api/http';
import { getCurriculumStats } from '../api/usage-endpoints';
import useStatsRequest from '../lib/use-stats-request';
import { catalogOptions, withCatalogsOf } from '../model/curriculum-filters';
import type { ExerciseOrder } from '../model/exercise-order';
import { LANGUAGE_FILTER, LEVEL_FILTER } from '../model/usage-labels';
import type { CurriculumFilters, ExerciseStats } from '../model/usage-types';
import CurriculumReport from './CurriculumReport';
import ExerciseDetail from './ExerciseDetail';
import FilterSelect from './FilterSelect';
import PeriodForm from './PeriodForm';
import { usePeriod } from './period-context';
import RequestState from './RequestState';

interface ExercisesViewProps {
  readonly ownId: number;
}

interface OpenedExercise {
  readonly exercise: ExerciseStats;
  readonly opener: HTMLButtonElement;
}

const EVERY_EXERCISE: CurriculumFilters = { catalog: '', language: '', level: '' };

const ExercisesView = ({ ownId }: ExercisesViewProps) => {
  const client = useApiClient();
  const { period } = usePeriod();
  const [filters, setFilters] = useState(EVERY_EXERCISE);
  const [order, setOrder] = useState<ExerciseOrder>('catalog');
  const [opened, setOpened] = useState<OpenedExercise | null>(null);
  const [catalogs, setCatalogs] = useState<readonly string[]>([]);
  const load = useCallback(
    async (signal: AbortSignal) => {
      const outcome = await getCurriculumStats(client, period, filters, signal);
      // A filtered answer only brings the chosen catalog.
      if (outcome.ok) setCatalogs((known) => withCatalogsOf(known, outcome.value.data.catalogs));
      return outcome;
    },
    [client, period, filters],
  );
  const request = useStatsRequest(load, ownId);
  const stats = request.data;

  const back = (): void => {
    const opener = opened?.opener;
    // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- the list has to be shown before its button takes the focus
    flushSync(() => setOpened(null));
    opener?.focus();
  };

  return (
    <div className="usage-view">
      <div className="usage-view" hidden={opened !== null}>
        <h3>Ejercicios</h3>
        <PeriodForm
          shown={stats?.period ?? null}
          withGranularity={false}
          failure={request.failure}
        />
        <div className="admin-filters">
          <FilterSelect
            label="Catálogo"
            value={filters.catalog}
            options={catalogOptions(catalogs)}
            onChange={(catalog) => setFilters({ ...filters, catalog })}
          />
          <FilterSelect
            label="Lenguaje"
            value={filters.language}
            options={LANGUAGE_FILTER}
            onChange={(language) => setFilters({ ...filters, language })}
          />
          <FilterSelect
            label="Nivel"
            value={filters.level}
            options={LEVEL_FILTER}
            onChange={(level) => setFilters({ ...filters, level })}
          />
        </div>
        <RequestState
          request={request}
          lead="No pudimos cargar los ejercicios."
          loadingText="Cargando los ejercicios…"
        />
        {stats === null ? null : (
          <CurriculumReport
            stats={stats}
            filters={filters}
            order={order}
            busy={request.loading}
            onOrder={setOrder}
            onOpen={(exercise, opener) => setOpened({ exercise, opener })}
          />
        )}
      </div>
      {opened === null ? null : <ExerciseDetail exercise={opened.exercise} onBack={back} />}
    </div>
  );
};

export default ExercisesView;
