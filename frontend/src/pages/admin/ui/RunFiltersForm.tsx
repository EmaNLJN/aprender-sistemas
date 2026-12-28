import { useForm } from 'react-hook-form';
import { TextField } from '../../../shared/ui/form';
import { RUN_STATUS_FILTER } from '../model/usage-labels';
import type { RunFilters } from '../model/usage-types';
import DateField from './DateField';
import FilterSelect from './FilterSelect';

interface RunFiltersFormProps {
  readonly filters: RunFilters;
  onChange(filters: RunFilters): void;
}

interface SentFilters {
  exercise: string;
  since: string;
}

const RunFiltersForm = ({ filters, onChange }: RunFiltersFormProps) => {
  const { register, handleSubmit } = useForm<SentFilters>({
    defaultValues: { exercise: filters.exercise, since: filters.since },
  });
  return (
    <div className="admin-filters">
      <FilterSelect
        label="Estado"
        value={filters.status}
        options={RUN_STATUS_FILTER}
        onChange={(status) => onChange({ ...filters, status })}
      />
      <form
        className="admin-filters"
        aria-label="Filtrar las ejecuciones"
        noValidate
        onSubmit={(event) =>
          void handleSubmit(({ exercise, since }) => onChange({ ...filters, exercise, since }))(
            event,
          )
        }
      >
        <TextField
          label="Ejercicio"
          autoComplete="off"
          registration={register('exercise')}
          messages={[]}
        />
        <DateField label="Desde" registration={register('since')} messages={[]} />
        <button type="submit" className="button secondary">
          Filtrar
        </button>
      </form>
    </div>
  );
};

export default RunFiltersForm;
