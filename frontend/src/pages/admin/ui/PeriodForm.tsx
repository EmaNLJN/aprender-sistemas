import { useEffect, useId } from 'react';
import { useForm } from 'react-hook-form';
import type { ApiFailure } from '../../../shared/api/http';
import { ServerError, describeFailure, messagesOf, showFailure } from '../../../shared/ui/form';
import { checkPeriod } from '../model/period';
import { PERIOD_FIELDS, isPeriodRejection } from '../model/stats-failure';
import { GRANULARITY_OPTIONS } from '../model/usage-labels';
import type { Granularity, PeriodMeta } from '../model/usage-types';
import DateField from './DateField';
import { usePeriod } from './period-context';

interface PeriodFormProps {
  readonly shown: PeriodMeta | null;
  readonly withGranularity: boolean;
  readonly failure: ApiFailure | null;
}

interface PeriodValues {
  from: string;
  to: string;
  granularity: Granularity;
}

const DATE_FIELDS = ['from', 'to'] as const;

function valuesOf(shown: PeriodMeta | null): PeriodValues | undefined {
  if (shown === null) return undefined;
  return { from: shown.from, to: shown.to, granularity: shown.granularity };
}

const PeriodForm = ({ shown, withGranularity, failure }: PeriodFormProps) => {
  const { period, choose } = usePeriod();
  const granularityId = useId();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<PeriodValues>({
    defaultValues: { from: '', to: '', granularity: period?.granularity ?? 'day' },
    values: valuesOf(shown),
    resetOptions: { keepDirtyValues: true },
  });

  useEffect(() => {
    if (failure === null || !isPeriodRejection(failure)) return;
    const fields = withGranularity ? PERIOD_FIELDS : DATE_FIELDS;
    showFailure(setError, describeFailure(failure, fields), fields);
  }, [failure, setError, withGranularity]);

  const apply = ({ from, to, granularity }: PeriodValues): void => {
    const problem = checkPeriod(from, to);
    if (problem !== null) {
      setError(problem.field, { type: 'period', message: problem.message }, { shouldFocus: true });
      return;
    }
    choose({ from, to, granularity });
  };

  return (
    <form
      className="admin-filters usage-period"
      aria-label="Período"
      noValidate
      onSubmit={(event) => void handleSubmit(apply)(event)}
    >
      <DateField label="Desde" registration={register('from')} messages={messagesOf(errors.from)} />
      <DateField label="Hasta" registration={register('to')} messages={messagesOf(errors.to)} />
      {withGranularity ? (
        <div className="form-field">
          <label className="field-label" htmlFor={granularityId}>
            Agrupar por
          </label>
          <select id={granularityId} className="form-input" {...register('granularity')}>
            {GRANULARITY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {errors.granularity === undefined ? null : (
            <ul className="form-errors">
              {messagesOf(errors.granularity).map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
      <button type="submit" className="button secondary">
        Aplicar
      </button>
      <ServerError messages={messagesOf(errors.root?.serverError)} takeFocus={false} />
    </form>
  );
};

export default PeriodForm;
