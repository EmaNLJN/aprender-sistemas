import { challenge } from './challenge.ts';
import {
  aNumber,
  numbers,
  numbersBy,
  numbersOf,
  pairs,
  pairsBy,
  type Input,
  type Pair,
} from './inputs.ts';

// Each door as the statement writes it: (from, to).
const doorsOf = (...value: Pair[]): Input<readonly Pair[]> => ({
  ...pairs(...value),
  say: value.length === 0 ? 'ninguno' : value.map(([from, to]) => `(${from}, ${to})`).join(', '),
});

const PIECES = 100_000;
const DOORS = 300_000;
const LINKS = PIECES - 1;

// A corridor of all the pieces whose doors come listed from the far end to the first one.
// The doors that are left over lead from piece 0 to piece 0.
const corridorBackwards = (say: string): Input<readonly Pair[]> =>
  pairsBy({
    count: DOORS,
    valueAt: (i) => [Math.max(LINKS - 1 - i, 0), Math.max(LINKS - i, 0)],
    rust: '(99998usize.saturating_sub(i), 99999usize.saturating_sub(i))',
    go: '[2]int{max(99998-i, 0), max(99999-i, 0)}',
    say,
  });

export default challenge<[readonly number[], readonly Pair[], readonly number[]], number>({
  number: 426,
  rust: 'cuantas_piezas',
  go: 'cuantasPiezas',
  wants: aNumber,
  oracle: (rings, doors, permits) => {
    // Goes over all the doors again and again, until a whole pass adds no piece.
    const reached = new Set([0]);
    let before = 0;
    while (reached.size > before) {
      before = reached.size;
      doors.forEach(([from, to], at) => {
        if (reached.has(from) && rings[from] <= permits[at]) reached.add(to);
      });
    }
    return reached.size;
  },
  quick: (rings, doors, permits) => {
    const open = rings.map((): number[] => []);
    doors.forEach(([from, to], at) => {
      if (rings[from] <= permits[at]) open[from].push(to);
    });
    const reached = new Set([0]);
    // A set can grow while it is walked, and the new pieces are walked too.
    for (const piece of reached) for (const next of open[piece]) reached.add(next);
    return reached.size;
  },
  random: (random) => {
    const rings = Array.from({ length: random(1, 6) }, () => random(0, 3));
    const piece = () => random(0, rings.length - 1);
    const doors = Array.from({ length: random(0, 10) }, (): Pair => [piece(), piece()]);
    return [rings, doors, doors.map(() => random(0, 3))];
  },
  say: (rings, doors, permits) =>
    doors === 'ninguno'
      ? `Anillos de las piezas: ${rings}. No hay puertas`
      : `Anillos de las piezas: ${rings}. Puertas: ${doors}. Permisos: ${permits}`,
  cases: [
    ['ejemplo', numbers(3, 3, 3), doorsOf([0, 1], [1, 2]), numbers(3, 3)],
    ['ejemplo', numbers(3, 0, 0), doorsOf([0, 1], [0, 2]), numbers(3, 0)],
    ['ejemplo', numbers(1, 1, 1, 1), doorsOf([0, 1], [2, 3]), numbers(2, 2)],
    ['mejor', numbers(2), doorsOf(), numbers()],
    ['borde', numbers(0, 0, 0), doorsOf(), numbers()],
    ['borde', numbers(0, 0), doorsOf([1, 0]), numbers(3)],
    ['borde', numbers(0, 0, 0), doorsOf([0, 1], [2, 1]), numbers(3, 3)],
    ['borde', numbers(2, 2), doorsOf([0, 1]), numbers(2)],
    ['borde', numbers(2, 2), doorsOf([0, 1]), numbers(1)],
    ['borde', numbers(0, 0), doorsOf([0, 1]), numbers(0)],
    ['borde', numbers(1, 3, 3), doorsOf([0, 1], [1, 2]), numbers(1, 1)],
    ['borde', numbers(3, 0, 1), doorsOf([0, 1], [1, 2]), numbers(3, 0)],
    ['tipico', numbers(0, 3, 0), doorsOf([0, 1], [1, 2]), numbers(0, 2)],
    ['tipico', numbers(0, 3, 0), doorsOf([0, 1], [1, 2]), numbers(0, 3)],
    ['borde', numbers(1), doorsOf([0, 0]), numbers(3)],
    ['borde', numbers(1, 1), doorsOf([0, 0], [0, 1], [0, 1]), numbers(3, 3, 3)],
    ['borde', numbers(2, 2), doorsOf([0, 1], [0, 1]), numbers(0, 3)],
    ['borde', numbers(2, 2), doorsOf([0, 1], [0, 1]), numbers(3, 0)],
    ['tipico', numbers(3, 3, 3), doorsOf([1, 2], [0, 1]), numbers(3, 3)],
    ['tipico', numbers(0, 0, 0, 0), doorsOf([0, 1], [1, 2], [2, 0], [2, 3]), numbers(0, 0, 0, 0)],
    ['tipico', numbers(0, 1, 2, 3), doorsOf([0, 1], [1, 2], [2, 3]), numbers(0, 1, 2)],
    ['tipico', numbers(0, 1, 2, 3), doorsOf([0, 1], [1, 2], [2, 3]), numbers(0, 1, 1)],
    ['tipico', numbers(3, 2, 1, 0), doorsOf([0, 1], [1, 2], [2, 3]), numbers(3, 2, 1)],
    ['tipico', numbers(1, 3, 1, 1), doorsOf([0, 1], [1, 2], [0, 2], [2, 3]), numbers(2, 1, 1, 1)],
    ['tipico', numbers(1, 0, 3, 0), doorsOf([0, 1], [0, 2], [1, 3], [2, 3]), numbers(3, 3, 0, 2)],
    ['borde', numbers(3, 0, 3, 0), doorsOf([0, 1], [1, 2], [2, 3]), numbers(3, 0, 2)],
    [
      'tipico',
      numbers(2, 2, 0, 3, 1),
      doorsOf([0, 1], [1, 2], [2, 3], [3, 4], [1, 4]),
      numbers(2, 3, 0, 2, 1),
    ],
    [
      'tipico',
      numbers(1, 2, 2, 0, 0, 3),
      doorsOf([3, 4], [0, 1], [1, 2], [2, 0], [4, 5], [2, 3]),
      numbers(3, 1, 2, 2, 3, 2),
    ],
    [
      'peor',
      numbersOf([[0], PIECES]),
      corridorBackwards(
        '300 000: un pasillo de la 0 a la 99 999 anotado desde el fondo hacia el principio, y las que sobran van de la 0 a la 0',
      ),
      numbersOf([[3], DOORS]),
    ],
    [
      'peor',
      numbersBy({
        count: PIECES,
        valueAt: (i) => i % 4,
        rust: 'i % 4',
        go: 'i % 4',
        say: '100 000 piezas, con anillos 0, 1, 2, 3, 0, 1 y así',
      }),
      corridorBackwards(
        '300 000: un pasillo de la 0 a la 99 999 anotado desde el fondo hacia el principio, y las que sobran van de la 0 a la 0',
      ),
      numbersBy({
        count: DOORS,
        valueAt: (i) => Math.max(LINKS - 1 - i, 0) % 4,
        rust: '99998u32.saturating_sub(i) % 4',
        go: 'max(99998-i, 0) % 4',
        say: 'cada puerta del pasillo, el anillo de la pieza de donde sale',
      }),
    ],
    [
      'peor',
      numbersOf([[1], PIECES]),
      pairsBy({
        count: DOORS,
        valueAt: (i) => [0, (i % LINKS) + 1],
        rust: '(0, i % 99999 + 1)',
        go: '[2]int{0, i%99999 + 1}',
        say: '300 000, todas salen de la pieza 0 y van pasando por las demás en orden',
      }),
      numbersOf([[1], DOORS]),
    ],
    [
      'peor',
      numbersOf([[2], PIECES]),
      corridorBackwards(
        '300 000: un pasillo de la 0 a la 99 999 anotado desde el fondo hacia el principio, y las que sobran van de la 0 a la 0',
      ),
      numbersBy({
        count: DOORS,
        valueAt: (i) => (i === 49_999 ? 1 : 2),
        rust: 'if i == 49999 { 1 } else { 2 }',
        go: '2 - max(1-max(i-49999, 49999-i), 0)',
        say: 'todos 2, salvo la puerta que sale de la pieza 49 999, que tiene 1',
      }),
    ],
    [
      'peor',
      numbersOf([[3], PIECES]),
      corridorBackwards(
        '300 000: un pasillo de la 0 a la 99 999 anotado desde el fondo hacia el principio, y las que sobran van de la 0 a la 0',
      ),
      numbersOf([[3], DOORS]),
    ],
  ],
});
