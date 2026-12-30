// What goes into a function and what comes out of it, in the two languages and in Spanish.
export interface Input<Value> {
  readonly value: Value;
  readonly rust: string;
  readonly go: string;
  readonly say: string;
}

export interface Output<Value> {
  readonly rust: (call: string, value: Value) => string;
  readonly go: (call: string, value: Value) => string;
  readonly say: (value: Value) => string;
}

// «1 000 000», as the workshop writes the thousands.
export const thousands = (value: number | bigint) =>
  String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

const times = (count: number) => `${thousands(count)} veces`;
const joined = (values: readonly (number | string)[]) => values.join(', ');

export const number = (value: number): Input<number> => ({
  value,
  rust: String(value),
  go: String(value),
  say: thousands(value),
});

// For what does not fit in a number of JavaScript.
export const whole = (value: bigint): Input<bigint> => ({
  value,
  rust: String(value),
  go: String(value),
  say: thousands(value),
});

export const text = (value: string): Input<string> => ({
  value,
  rust: JSON.stringify(value),
  go: JSON.stringify(value),
  say: value === '' ? 'nada' : `«${value}»`,
});

export const numbers = (...value: number[]): Input<readonly number[]> => ({
  value,
  rust: `&[${joined(value)}]`,
  go: `[]int{${joined(value)}}`,
  say: value.length === 0 ? 'ninguno' : value.map(thousands).join(', '),
});

export const texts = (...value: string[]): Input<readonly string[]> => ({
  value,
  rust: `&[${value.map((one) => JSON.stringify(one)).join(', ')}]`,
  go: `[]string{${value.map((one) => JSON.stringify(one)).join(', ')}}`,
  say: value.length === 0 ? 'ninguno' : value.map((one) => `«${one}»`).join(', '),
});

export const flags = (...value: boolean[]): Input<readonly boolean[]> => ({
  value,
  rust: `&[${value.join(', ')}]`,
  go: `[]bool{${value.join(', ')}}`,
  say: value.length === 0 ? 'ninguno' : value.map((one) => (one ? 'sí' : 'no')).join(', '),
});

export type Pair = readonly [number, number];

export const pairs = (...value: Pair[]): Input<readonly Pair[]> => ({
  value,
  rust: `&[${value.map(([one, other]) => `(${one}, ${other})`).join(', ')}]`,
  go: `[][2]int{${value.map(([one, other]) => `{${one}, ${other}}`).join(', ')}}`,
  say:
    value.length === 0
      ? 'ninguno'
      : value.map(([one, other]) => `${thousands(one)}-${thousands(other)}`).join(', '),
});

// The big ones are written in few letters: a piece, and how many times it goes.
export const textOf = (...pieces: readonly (readonly [string, number])[]): Input<string> => ({
  value: pieces.map(([piece, count]) => piece.repeat(count)).join(''),
  rust: `&(${pieces.map(([piece, count]) => `"${piece}".repeat(${count})`).join(' + &')})`,
  go: pieces.map(([piece, count]) => `strings.Repeat("${piece}", ${count})`).join(' + '),
  say: pieces.map(([piece, count]) => `«${piece}» ${times(count)}`).join(', y después '),
});

export const numbersOf = (
  ...pieces: readonly (readonly [readonly number[], number])[]
): Input<readonly number[]> => ({
  value: pieces.flatMap(([piece, count]) => Array.from({ length: count }, () => piece).flat()),
  rust: `&[${pieces.map(([piece, count]) => `vec![${joined(piece)}].repeat(${count})`).join(', ')}].concat()`,
  go: `slices.Concat(${pieces.map(([piece, count]) => `slices.Repeat([]int{${joined(piece)}}, ${count})`).join(', ')})`,
  say: pieces
    .map(([piece, count]) => `${piece.map(thousands).join(', ')}, ${times(count)}`)
    .join('; y después '),
});

export const pairsOf = (pair: Pair, count: number): Input<readonly Pair[]> => ({
  value: Array.from({ length: count }, () => pair),
  rust: `&vec![(${joined(pair)})].repeat(${count})`,
  go: `slices.Repeat([][2]int{{${joined(pair)}}}, ${count})`,
  say: `${pair.map(thousands).join('-')}, ${times(count)}`,
});

// A list that a rule makes, for the sizes where writing it down is not possible.
interface Rule<Value> {
  readonly count: number;
  readonly valueAt: (index: number) => Value;
  // The same rule, with `i` for the index.
  readonly rust: string;
  readonly go: string;
  readonly say: string;
}

const goList = (type: string, count: number, rule: string) =>
  `func() []${type} { l := make([]${type}, ${count}); for i := range l { l[i] = ${rule} }; return l }()`;

export const numbersBy = (rule: Rule<number>): Input<readonly number[]> => ({
  value: Array.from({ length: rule.count }, (_, index) => rule.valueAt(index)),
  rust: `&(0..${rule.count}).map(|i| ${rule.rust}).collect::<Vec<_>>()`,
  go: goList('int', rule.count, rule.go),
  say: rule.say,
});

export const flagsBy = (rule: Rule<boolean>): Input<readonly boolean[]> => ({
  value: Array.from({ length: rule.count }, (_, index) => rule.valueAt(index)),
  rust: `&(0..${rule.count}).map(|i| ${rule.rust}).collect::<Vec<bool>>()`,
  go: goList('bool', rule.count, rule.go),
  say: rule.say,
});

// Words with a space between them. In Rust the rule gives a String, and in Go, a string.
export const wordsBy = (rule: Rule<string>): Input<string> => ({
  value: Array.from({ length: rule.count }, (_, index) => rule.valueAt(index)).join(' '),
  rust: `&(0..${rule.count}).map(|i| ${rule.rust}).collect::<Vec<_>>().join(" ")`,
  go: `strings.Join(${goList('string', rule.count, rule.go)}, " ")`,
  say: rule.say,
});

export const pairsBy = (rule: Rule<Pair>): Input<readonly Pair[]> => ({
  value: Array.from({ length: rule.count }, (_, index) => rule.valueAt(index)),
  rust: `&(0..${rule.count}).map(|i| ${rule.rust}).collect::<Vec<_>>()`,
  go: goList('[2]int', rule.count, rule.go),
  say: rule.say,
});

export const aNumber: Output<number | bigint> = {
  rust: (call, value) => `${call} == ${value}`,
  go: (call, value) => `${call} == ${value}`,
  say: thousands,
};

export const yesOrNo: Output<boolean> = {
  rust: (call, value) => (value ? call : `!${call}`),
  go: (call, value) => (value ? call : `!${call}`),
  say: String,
};

// The answer to a big input is only one letter, many times.
function repeatedLetter(value: string): string | null {
  return value.length > 40 && new Set(value).size === 1 ? value[0] : null;
}

export const aText: Output<string> = {
  rust: (call, value) => {
    const letter = repeatedLetter(value);
    return letter === null
      ? `${call} == ${JSON.stringify(value)}`
      : `${call} == "${letter}".repeat(${value.length})`;
  },
  go: (call, value) => {
    const letter = repeatedLetter(value);
    return letter === null
      ? `${call} == ${JSON.stringify(value)}`
      : `${call} == strings.Repeat("${letter}", ${value.length})`;
  },
  say: (value) => {
    const letter = repeatedLetter(value);
    if (letter !== null) return `«${letter}» ${times(value.length)}`;
    return value === '' ? 'un texto vacío' : `«${value}»`;
  },
};

const LONG = 40;

// Each number times its place, all together: it changes if one of them moves.
const checksum = (value: readonly number[]) =>
  value.reduce((sum, one, index) => sum + BigInt(index + 1) * BigInt(one), 0n);

export const someNumbers: Output<readonly number[]> = {
  rust: (call, value) => {
    if (value.length === 0) return `${call}.is_empty()`;
    if (value.length <= LONG) return `${call} == [${joined(value)}]`;
    return `${call}.iter().enumerate().map(|(i, v)| (i as i64 + 1) * (*v as i64)).sum::<i64>() == ${checksum(value)}`;
  },
  go: (call, value) => {
    if (value.length === 0) return `len(${call}) == 0`;
    if (value.length <= LONG) return `slices.Equal(${call}, []int{${joined(value)}})`;
    return `func() int { s := 0; for i, v := range ${call} { s += (i + 1) * v }; return s }() == ${checksum(value)}`;
  },
  say: (value) => {
    if (value.length === 0) return 'una lista vacía';
    if (value.length <= LONG) return value.map(thousands).join(', ');
    const first = value.slice(0, 3).map(thousands).join(', ');
    return `una lista de ${thousands(value.length)}, que empieza con ${first} y termina con ${thousands(value[value.length - 1])}`;
  },
};
