interface Option<Value> {
  readonly value: Value;
  readonly label: string;
}

interface ChoiceProps<Value> {
  readonly legend: string;
  readonly options: readonly Option<Value>[];
  readonly value: Value | null;
  readonly onChange: (value: Value) => void;
}

const Choice = <Value extends string | number>({
  legend,
  options,
  value,
  onChange,
}: ChoiceProps<Value>) => (
  <div className="exercise-choice" role="group" aria-label={legend}>
    <span aria-hidden="true">{legend}</span>
    {options.map((option) => (
      <button
        key={option.value}
        aria-pressed={option.value === value}
        onClick={() => onChange(option.value)}
      >
        {option.label}
      </button>
    ))}
  </div>
);

export default Choice;
