import { challenge } from './challenge.ts';
import { aNumber, numbers, numbersBy, pairs, pairsBy, pairsOf, type Pair } from './inputs.ts';

const PIECES = 131_072;
const CHANGES = 100_000;
const MODULUS = 1009;

const join = (left: number, right: number) => (left * 31 + right) % MODULUS;

const rootOf = (pieces: readonly number[]) => {
  let level = [...pieces];
  while (level.length > 1)
    level = Array.from({ length: level.length / 2 }, (_, i) =>
      join(level[2 * i], level[2 * i + 1]),
    );
  return level[0];
};

const scattered = numbersBy({
  count: PIECES,
  valueAt: (i) => (i * 7) % MODULUS,
  rust: '(i * 7) % 1009',
  go: '(i * 7) % 1009',
  say: '131 072: el número del pedazo i es el resto de dividir i * 7 por 1 009',
});

const changes = (say: string, rust: string, go: string, valueAt: (index: number) => Pair) =>
  pairsBy({ count: CHANGES, valueAt, rust, go, say });

// Merkle trees: the root after each piece that changes.
export default challenge<[readonly number[], readonly Pair[]], number>({
  number: 414,
  rust: 'suma_de_raices',
  go: 'sumaDeRaices',
  wants: aNumber,
  oracle: (pieces, updates) => {
    const current = [...pieces];
    let total = 0;
    for (const [piece, value] of updates) {
      current[piece] = value;
      total += rootOf(current);
    }
    return total;
  },
  quick: (pieces, updates) => {
    // Each piece adds to the root its number times 31 as many times as it goes to the left.
    const weight = pieces.map((_, piece) => {
      let result = 1;
      for (let half = pieces.length / 2; half >= 1; half /= 2)
        if ((piece & half) === 0) result = (result * 31) % MODULUS;
      return result;
    });
    const current = [...pieces];
    let root = current.reduce((sum, value, piece) => (sum + value * weight[piece]) % MODULUS, 0);
    // A single piece is the root as it is, and its weight is 1.
    let total = 0;
    for (const [piece, value] of updates) {
      root = (root + (value - current[piece] + MODULUS) * weight[piece]) % MODULUS;
      current[piece] = value;
      total += root;
    }
    return total;
  },
  random: (random) => {
    const count = 2 ** random(0, 4);
    const value = () => random(0, 1) * random(0, 1008);
    return [
      Array.from({ length: count }, value),
      Array.from({ length: random(0, 6) }, (): Pair => [random(0, count - 1), value()]),
    ];
  },
  say: (pieces, updates) =>
    `Los pedazos son ${pieces}. ${updates === 'ninguno' ? 'No hay ningún cambio' : `Los cambios, cada uno como pedazo-número nuevo: ${updates}`}`,
  cases: [
    ['ejemplo', numbers(12, 40), pairs([0, 5])],
    ['ejemplo', numbers(12, 40, 7, 31), pairs([2, 7])],
    ['ejemplo', numbers(1, 2, 3, 4), pairs([0, 0], [3, 9])],
    ['borde', numbers(500), pairs([0, 3])],
    ['borde', numbers(8), pairs()],
    ['mejor', numbers(0, 0), pairs([1, 6])],
    ['borde', numbers(9, 4, 2, 7), pairs()],
    ['borde', numbers(5), pairs([0, 1008], [0, 0], [0, 1008])],
    ['borde', numbers(1, 0), pairs([0, 1])],
    ['borde', numbers(0, 1), pairs([1, 1])],
    ['borde', numbers(10, 20), pairs([0, 10])],
    ['tipico', numbers(3, 8), pairs([1, 2], [1, 9])],
    ['tipico', numbers(100, 200), pairs([0, 300], [1, 400])],
    ['tipico', numbers(1008, 1008), pairs([0, 1008])],
    ['tipico', numbers(1, 2, 3, 4), pairs([1, 5])],
    ['tipico', numbers(1, 2, 3, 4), pairs([2, 5])],
    ['borde', numbers(1, 2, 3, 4), pairs([3, 4], [3, 4], [3, 4])],
    ['borde', numbers(6, 6, 6, 6), pairs([0, 7], [0, 6])],
    ['tipico', numbers(50, 60, 70, 80), pairs([0, 1], [1, 2], [2, 3], [3, 4])],
    ['tipico', numbers(50, 60, 70, 80), pairs([3, 4], [2, 3], [1, 2], [0, 1])],
    ['tipico', numbers(0, 0, 0, 0), pairs([0, 1], [3, 1])],
    ['tipico', numbers(9, 8, 7, 6, 5, 4, 3, 2), pairs([0, 100])],
    ['tipico', numbers(9, 8, 7, 6, 5, 4, 3, 2), pairs([7, 100])],
    ['tipico', numbers(9, 8, 7, 6, 5, 4, 3, 2), pairs([4, 1], [3, 1], [4, 5], [3, 6])],
    ['tipico', numbers(1, 1, 1, 1, 1, 1, 1, 1), pairs([5, 500], [2, 900], [5, 1], [2, 1])],
    [
      'tipico',
      numbers(11, 22, 33, 44, 55, 66, 77, 88, 99, 110, 121, 132, 143, 154, 165, 176),
      pairs([0, 1], [15, 1], [8, 1], [7, 1], [8, 99]),
    ],
    ['borde', numbers(1008, 0, 1008, 0), pairs([1, 1008], [3, 1008], [0, 0], [2, 0])],
    [
      'peor',
      scattered,
      changes(
        '100 000 cambios salteados: el número i cambia el pedazo que sale del resto de i * 7919 por 131 072, y pone el resto de i por 1 009',
        '(i * 7919 % 131072, i as u32 % 1009)',
        '[2]int{i * 7919 % 131072, i % 1009}',
        (i) => [(i * 7919) % PIECES, i % MODULUS],
      ),
    ],
    [
      'peor',
      scattered,
      changes(
        '100 000 cambios, todos en el último pedazo: ponen 0, 1, 2… hasta 1 008, y vuelven a empezar',
        '(131071, i as u32 % 1009)',
        '[2]int{131071, i % 1009}',
        (i) => [PIECES - 1, i % MODULUS],
      ),
    ],
    [
      'peor',
      numbersBy({
        count: PIECES,
        valueAt: () => 0,
        rust: 'i * 0',
        go: 'i * 0',
        say: '131 072, todos con un 0',
      }),
      changes(
        '100 000 cambios que ponen un 1 en los pedazos 0, 1, 2… hasta el 99 999',
        '(i, 1)',
        '[2]int{i, 1}',
        (i) => [i, 1],
      ),
    ],
    ['peor', scattered, pairsOf([0, 5], CHANGES)],
    [
      'peor',
      scattered,
      changes(
        '100 000 cambios que bajan desde el último pedazo, de a uno, y ponen siempre 1 008',
        '(131071 - i, 1008)',
        '[2]int{131071 - i, 1008}',
        (i) => [PIECES - 1 - i, 1008],
      ),
    ],
  ],
});
