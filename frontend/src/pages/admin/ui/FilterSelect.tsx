import { useId } from 'react';

export interface FilterOption<V extends string> {
  readonly value: V;
  readonly label: string;
}

interface FilterSelectProps<V extends string> {
  readonly label: string;
  readonly value: V;
  readonly options: readonly FilterOption<V>[];
  onChange(value: V): void;
}

const FilterSelect = <V extends string>({
  label,
  value,
  options,
  onChange,
}: FilterSelectProps<V>) => {
  const id = useId();
  const choose = (chosen: string): void => {
    const option = options.find((candidate) => candidate.value === chosen);
    if (option !== undefined) onChange(option.value);
  };
  return (
    <div className="form-field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <select
        id={id}
        className="form-input"
        value={value}
        onChange={(event) => choose(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
};

export default FilterSelect;
