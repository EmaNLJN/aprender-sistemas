interface KeyRowProps<Key> {
  // What the group is for, and the words that go before its short buttons.
  readonly label: string;
  readonly legend: string;
  readonly keys: readonly Key[];
  readonly nameOf: (key: Key) => string;
  readonly pressed?: readonly Key[];
  readonly onPress: (key: Key) => void;
}

const KeyRow = <Key extends string | number>({
  label,
  legend,
  keys,
  nameOf,
  pressed,
  onPress,
}: KeyRowProps<Key>) => (
  <div className="exercise-choice" role="group" aria-label={label}>
    <span aria-hidden="true">{legend}</span>
    {keys.map((key) => (
      <button
        key={key}
        aria-label={nameOf(key)}
        aria-pressed={pressed?.includes(key)}
        onClick={() => onPress(key)}
      >
        {key}
      </button>
    ))}
  </div>
);

export default KeyRow;
