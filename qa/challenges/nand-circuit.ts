import { challenge } from './challenge.ts';
import { flags, flagsBy, pairs, pairsBy, yesOrNo, type Pair } from './inputs.ts';

const GATES = 300_000;

const nand = (one: boolean, other: boolean) => !(one && other);

export default challenge<[readonly boolean[], readonly Pair[]], boolean>({
  number: 423,
  rust: 'salida',
  go: 'salida',
  wants: yesOrNo,
  oracle: (inputs, gates) => {
    // Asks for the last wire and goes backwards, remembering what it already answered.
    const known = new Map<number, boolean>();
    const wire = (at: number): boolean => {
      if (at < inputs.length) return inputs[at];
      const seen = known.get(at);
      if (seen !== undefined) return seen;
      const [one, other] = gates[at - inputs.length];
      const value = nand(wire(one), wire(other));
      known.set(at, value);
      return value;
    };
    return wire(inputs.length + gates.length - 1);
  },
  quick: (inputs, gates) => {
    // The same walk with its own stack, so that a long chain fits.
    const values: (boolean | undefined)[] = [...inputs];
    const last = inputs.length + gates.length - 1;
    const pending = [last];
    while (pending.length > 0) {
      const at = pending[pending.length - 1];
      if (values[at] !== undefined) {
        pending.pop();
        continue;
      }
      const [one, other] = gates[at - inputs.length];
      if (values[one] === undefined) pending.push(one);
      else if (values[other] === undefined) pending.push(other);
      else values[at] = nand(values[one], values[other]);
    }
    return values[last] === true;
  },
  random: (random) => {
    const inputs = Array.from({ length: random(1, 4) }, () => random(0, 1) === 1);
    const gates = Array.from({ length: random(0, 8) }, (_, index): Pair => {
      const top = inputs.length + index - 1;
      return [random(0, top), random(0, top)];
    });
    return [inputs, gates];
  },
  say: (inputs, gates) =>
    `Entradas: ${inputs}. ${gates === 'ninguno' ? 'No hay compuertas' : `Compuertas: ${gates}`}`,
  cases: [
    ['ejemplo', flags(true, true), pairs([0, 1])],
    ['ejemplo', flags(true, false), pairs([0, 1])],
    ['ejemplo', flags(true, true), pairs([0, 1], [2, 2])],
    ['mejor', flags(true), pairs()],
    ['borde', flags(false), pairs()],
    ['borde', flags(true, false), pairs()],
    ['borde', flags(false, false, true), pairs()],
    ['borde', flags(true), pairs([0, 0])],
    ['borde', flags(false), pairs([0, 0])],
    ['borde', flags(false, false), pairs([0, 1])],
    ['borde', flags(false, true), pairs([0, 1])],
    ['borde', flags(false, true), pairs([1, 1])],
    ['borde', flags(true, false), pairs([0, 0])],
    ['tipico', flags(true, false), pairs([0, 0], [1, 1], [2, 3])],
    ['tipico', flags(false, false), pairs([0, 0], [1, 1], [2, 3])],
    ['tipico', flags(true, true), pairs([0, 0], [1, 1], [2, 3])],
    ['tipico', flags(true, true), pairs([0, 1], [0, 2], [1, 2], [3, 4])],
    ['tipico', flags(true, false), pairs([0, 1], [0, 2], [1, 2], [3, 4])],
    ['tipico', flags(false, false), pairs([0, 1], [0, 2], [1, 2], [3, 4])],
    ['borde', flags(true, true), pairs([0, 1], [0, 0])],
    ['borde', flags(true, false), pairs([0, 1], [0, 1], [1, 1])],
    ['tipico', flags(true, true, false), pairs([0, 1], [3, 2])],
    ['tipico', flags(true, true, true), pairs([0, 1], [3, 2])],
    ['tipico', flags(false, true, true), pairs([1, 2], [0, 3], [4, 3])],
    ['borde', flags(true, false, false), pairs([1, 2], [0, 0])],
    ['tipico', flags(true), pairs([0, 0], [1, 1], [2, 2])],
    ['tipico', flags(true), pairs([0, 0], [1, 0], [2, 1], [3, 2])],
    ['tipico', flags(true, false, true, false), pairs([0, 2], [1, 3], [4, 5], [6, 0], [7, 6])],
    ['tipico', flags(true, true), pairs([0, 1], [2, 2], [3, 3], [4, 0], [5, 1], [6, 5])],
    [
      'peor',
      flags(true),
      pairsBy({
        count: GATES,
        valueAt: (i) => [i, i],
        rust: '(i, i)',
        go: '[2]int{i, i}',
        say: '300 000 en fila: cada una usa dos veces el cable anterior',
      }),
    ],
    [
      'peor',
      flags(true),
      pairsBy({
        count: GATES - 1,
        valueAt: (i) => [i, i],
        rust: '(i, i)',
        go: '[2]int{i, i}',
        say: '299 999 en fila: cada una usa dos veces el cable anterior',
      }),
    ],
    [
      'peor',
      flags(true, false),
      pairsBy({
        count: GATES,
        valueAt: (i) => [i, i + 1],
        rust: '(i, i + 1)',
        go: '[2]int{i, i + 1}',
        say: '300 000: cada una usa los dos cables anteriores',
      }),
    ],
    [
      'peor',
      flagsBy({
        count: 1000,
        valueAt: (i) => i % 2 === 0,
        rust: 'i % 2 == 0',
        go: 'i%2 == 0',
        say: '1 000: true, false, true, false y así',
      }),
      pairsBy({
        count: GATES,
        valueAt: (i) => [i % 1000, i + 999],
        rust: '(i % 1000, i + 999)',
        go: '[2]int{i % 1000, i + 999}',
        say: '300 000: cada una usa el cable anterior y una entrada, recorriendo las entradas en orden',
      }),
    ],
    [
      'peor',
      flags(false),
      pairsBy({
        count: GATES,
        valueAt: (i) => [i, i],
        rust: '(i, i)',
        go: '[2]int{i, i}',
        say: '300 000 en fila: cada una usa dos veces el cable anterior',
      }),
    ],
  ],
});
