import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import type { ApiFailure } from '../../../shared/api/http';
import { TextField, describeFailure, messagesOf, showFailure } from '../../../shared/ui/form';
import { RUN_FIELDS, isRejectionOf } from '../model/stats-failure';
import { RUN_STATUS_FILTER } from '../model/usage-labels';
import type { RunFilters } from '../model/usage-types';
import DateField from './DateField';
import FilterSelect from './FilterSelect';

interface RunFiltersFormProps {
  readonly filters: RunFilters;
  readonly failure: ApiFailure | null;
  onChange(filters: RunFilters): void;
}

interface SentFilters {
  exercise: string;
  since: string;
}

const RunFiltersForm = ({ filters, failure, onChange }: RunFiltersFormProps) => {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<SentFilters>({
    defaultValues: { exercise: filters.exercise, since: filters.since },
  });
  const sendWith = (status: RunFilters['status']) =>
    handleSubmit(({ exercise, since }) => onChange({ status, exercise: exercise.trim(), since }));

  useEffect(() => {
    if (failure === null || !isRejectionOf(failure, RUN_FIELDS)) return;
    showFailure(setError, describeFailure(failure, RUN_FIELDS), RUN_FIELDS);
  }, [failure, setError]);

  return (
    <div className="admin-filters">
      <FilterSelect
        label="Estado"
        value={filters.status}
        options={RUN_STATUS_FILTER}
        onChange={(status) => void sendWith(status)()}
      />
      <form
        className="admin-filters"
        aria-label="Filtrar las ejecuciones"
        noValidate
        onSubmit={(event) => void sendWith(filters.status)(event)}
      >
        <TextField
          label="Ejercicio"
          autoComplete="off"
          hint="El código del ejercicio, por ejemplo rust-01."
          registration={register('exercise')}
          messages={messagesOf(errors.exercise)}
        />
        <DateField
          label="Desde"
          registration={register('since')}
          messages={messagesOf(errors.since)}
        />
        <button type="submit" className="button secondary">
          Filtrar
        </button>
      </form>
    </div>
  );
};

export default RunFiltersForm;
