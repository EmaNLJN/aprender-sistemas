import { challenge } from './challenge.ts';
import {
  aNumber,
  numbers,
  numbersBy,
  pairs,
  pairsBy,
  thousands,
  type Input,
  type Pair,
} from './inputs.ts';

const COUNT = 100_000;
const BILLION = 1_000_000_000;

// The same list of pairs, told as changes: with negative scores, «0--5» would be unreadable.
const told = (input: Input<readonly Pair[]>, say?: string): Input<readonly Pair[]> => ({
  ...input,
  say:
    say ??
    (input.value.length === 0
      ? 'ninguno'
      : input.value.map(([player, score]) => `el ${player} pasa a ${thousands(score)}`).join(', ')),
});
const changes = (...value: Pair[]) => told(pairs(...value));

const board = (valueAt: (index: number) => number, rust: string, go: string, say: string) =>
  numbersBy({ count: COUNT, valueAt, rust, go, say: `100 000 jugadores, ${say}` });

const many = (valueAt: (index: number) => Pair, rust: string, go: string, say: string) => {
  const all = `100 000: ${say}`;
  return told(pairsBy({ count: COUNT, valueAt, rust, go, say: all }), all);
};

// A review of trees: the sum of the leading score after each change.
export default challenge<[readonly number[], readonly Pair[]], number>({
  number: 417,
  rust: 'suma_de_punteros',
  go: 'sumaDePunteros',
  wants: aNumber,
  oracle: (points, updates) => {
    const scores = [...points];
    return updates.reduce((sum, [player, score]) => {
      scores[player] = score;
      return sum + Math.max(...scores);
    }, 0);
  },
  quick: (points, updates) => {
    // Splits the players into stretches and remembers the highest score of each one.
    const scores = [...points];
    const size = Math.ceil(Math.sqrt(scores.length));
    const bestOfStretch = (stretch: number) =>
      scores
        .slice(stretch * size, (stretch + 1) * size)
        .reduce((best, one) => Math.max(best, one), -Infinity);
    const bests = Array.from({ length: Math.ceil(scores.length / size) }, (_, i) =>
      bestOfStretch(i),
    );
    let sum = 0;
    for (const [player, score] of updates) {
      scores[player] = score;
      bests[Math.floor(player / size)] = bestOfStretch(Math.floor(player / size));
      sum += bests.reduce((best, one) => Math.max(best, one), -Infinity);
    }
    return sum;
  },
  random: (random) => {
    const players = random(1, 6);
    return [
      Array.from({ length: players }, () => random(-4, 4)),
      Array.from({ length: random(0, 9) }, (): Pair => [random(0, players - 1), random(-4, 4)]),
    ];
  },
  say: (points, updates) =>
    `Puntajes, desde el jugador 0: ${points}. ${updates === 'ninguno' ? 'No hay ningún cambio' : `Cambios: ${updates}`}`,
  cases: [
    ['ejemplo', numbers(10, 20), changes([0, 30], [0, 5])],
    ['ejemplo', numbers(5, 1, 3), changes([1, 8], [2, 4])],
    ['ejemplo', numbers(7, 9), changes([1, 2])],
    ['borde', numbers(4, 6), changes()],
    ['mejor', numbers(3), changes([0, 8])],
    ['borde', numbers(100), changes([0, 1], [0, 2])],
    ['borde', numbers(50, 40, 30), changes([0, 10])],
    ['borde', numbers(-5, -3), changes([0, -4])],
    ['borde', numbers(-8, -9, -7), changes([2, -20], [0, -30], [1, -10])],
    ['borde', numbers(0, 0), changes([0, -1], [1, -1])],
    ['borde', numbers(9, 9), changes([0, 1])],
    ['borde', numbers(9, 9, 2), changes([0, 1], [1, 1], [2, 1])],
    ['borde', numbers(5, 6), changes([1, 6], [1, 6])],
    ['borde', numbers(1, 2, 3), changes([2, 3], [1, 3], [0, 3])],
    ['tipico', numbers(10, 20, 30), changes([0, 40], [0, 0], [1, 35])],
    ['tipico', numbers(8, 6, 4, 2), changes([0, 1], [1, 1], [2, 1], [3, 1])],
    ['tipico', numbers(1, 1, 1, 1), changes([3, 5], [2, 6], [1, 7], [0, 8])],
    ['tipico', numbers(15, 4, 12, 9, 7), changes([0, 3], [4, 20], [4, 2], [2, 8])],
    ['borde', numbers(BILLION, -BILLION), changes([0, -BILLION], [1, BILLION])],
    ['borde', numbers(BILLION, BILLION), changes([0, BILLION], [1, BILLION], [0, BILLION])],
    ['borde', numbers(-BILLION), changes([0, -BILLION], [0, -BILLION])],
    ['tipico', numbers(0, 0, 0), changes([1, 5], [1, -5], [2, -1], [0, -2])],
    ['tipico', numbers(3, 14, 15, 9, 2, 6), changes([2, 1], [1, 1], [3, 1], [5, 1])],
    ['borde', numbers(2, 4, 6, 8, 10, 12, 14), changes([6, 0], [5, 0], [4, 0], [0, 1])],
    ['tipico', numbers(20, 25, 22), changes([1, 21], [2, 19], [0, 26], [0, 18], [2, 30])],
    ['tipico', numbers(-2, 7, -2, 7, -2), changes([1, -3], [3, -3], [4, -1])],
    ['tipico', numbers(5, 5, 5, 5, 5), changes([4, 4], [3, 4], [2, 4], [1, 4], [0, 4])],
    [
      'peor',
      board((i) => i, 'i', 'i', 'con 0, 1, 2… hasta 99 999 puntos'),
      many(
        (i) => [COUNT - 1 - i, -1],
        '(99999 - i, -1)',
        '[2]int{99999 - i, -1}',
        'pasan a -1 el jugador 99 999, el 99 998, y así hasta el 0',
      ),
    ],
    [
      'peor',
      board(
        (i) => BILLION - i,
        `${BILLION} - i`,
        `${BILLION} - i`,
        'con 1 000 000 000, 999 999 999, y así bajando de a uno',
      ),
      many(
        (i) => [i, -BILLION],
        `(i, -${BILLION})`,
        `[2]int{i, -${BILLION}}`,
        'pasan a -1 000 000 000 el jugador 0, el 1, y así hasta el 99 999',
      ),
    ],
    [
      'peor',
      board(
        (i) => (i === COUNT - 1 ? BILLION : 0),
        `if i == 99999 { ${BILLION} } else { 0 }`,
        `(i / 99999) * ${BILLION}`,
        'todos con 0 menos el último, que tiene 1 000 000 000',
      ),
      many(
        (i) => [COUNT - 1, BILLION - 1 - i],
        `(99999, ${BILLION - 1} - i)`,
        `[2]int{99999, ${BILLION - 1} - i}`,
        'el jugador 99 999 pasa a 999 999 999, después a 999 999 998, y así bajando de a uno',
      ),
    ],
    [
      'peor',
      board(
        (i) => i - BILLION,
        `i - ${BILLION}`,
        `i - ${BILLION}`,
        'con -1 000 000 000, -999 999 999, y así subiendo de a uno',
      ),
      many(
        (i) => [COUNT - 1 - i, -BILLION],
        `(99999 - i, -${BILLION})`,
        `[2]int{99999 - i, -${BILLION}}`,
        'pasan a -1 000 000 000 el jugador 99 999, el 99 998, y así hasta el 0',
      ),
    ],
    [
      'peor',
      // 17679 undoes 7919: the player (i * 7919) % 100000 has 99999 - i points.
      board(
        (i) => COUNT - 1 - ((i * 17679) % COUNT),
        '99999 - (i * 17679) % 100000',
        '99999 - (i*17679)%100000',
        'con todos los puntajes de 0 a 99 999, mezclados',
      ),
      many(
        (i) => [(i * 7919) % COUNT, -1],
        '((i * 7919) % 100000, -1)',
        '[2]int{(i * 7919) % 100000, -1}',
        'cada vez, el jugador que va primero pasa a -1',
      ),
    ],
  ],
});
