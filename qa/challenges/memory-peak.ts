import { challenge } from './challenge.ts';
import { aNumber, numbers, numbersBy, numbersOf } from './inputs.ts';

const PIECES = 200_000;
const TRILLION = 1_000_000_000_000;
const BILLION = 1_000_000_000;

type Lists = readonly [readonly number[], readonly number[], readonly number[]];

// A review of the MMU: the most memory that was taken at the same time.
export default challenge<Lists, number>({
  number: 442,
  rust: 'pico',
  go: 'pico',
  wants: aNumber,
  oracle: (asked, freed, sizes) =>
    // The memory only goes up when a piece is asked for: looks at those minutes, one by one.
    asked.reduce((most, minute) => {
      const taken = sizes.reduce(
        (sum, size, piece) => (asked[piece] <= minute && minute < freed[piece] ? sum + size : sum),
        0,
      );
      return Math.max(most, taken);
    }, 0),
  quick: (asked, freed, sizes) => {
    // Everything asked for up to a minute, minus everything freed up to it.
    const totals = (minutes: readonly number[]) => {
      const sorted = minutes
        .map((minute, piece) => [minute, sizes[piece]])
        .sort((one, other) => one[0] - other[0]);
      let sum = 0;
      const upTo = sorted.map(([, size]) => (sum += size));
      return (minute: number) => {
        let [from, to] = [0, sorted.length];
        while (from < to) {
          const middle = Math.floor((from + to) / 2);
          if (sorted[middle][0] <= minute) from = middle + 1;
          else to = middle;
        }
        return from === 0 ? 0 : upTo[from - 1];
      };
    };
    const askedUpTo = totals(asked);
    const freedUpTo = totals(freed);
    return asked.reduce((most, minute) => Math.max(most, askedUpTo(minute) - freedUpTo(minute)), 0);
  },
  random: (random) => {
    const asked = Array.from({ length: random(0, 8) }, () => random(0, 10));
    const freed = asked.map((minute) => minute + random(1, 6));
    return [asked, freed, asked.map(() => random(1, 9))];
  },
  say: (asked, freed, sizes) =>
    asked === 'ninguno'
      ? 'No hay ningún pedazo'
      : `Minutos en que se piden: ${asked}. Minutos en que se sueltan: ${freed}. Tamaños: ${sizes}`,
  cases: [
    ['ejemplo', numbers(1, 2), numbers(5, 7), numbers(10, 20)],
    ['ejemplo', numbers(1, 6), numbers(4, 9), numbers(8, 3)],
    ['ejemplo', numbers(0, 0, 0), numbers(2, 9, 9), numbers(1, 2, 3)],
    ['borde', numbers(), numbers(), numbers()],
    ['mejor', numbers(3), numbers(4), numbers(7)],
    ['borde', numbers(1, 5), numbers(5, 9), numbers(4, 6)],
    ['borde', numbers(5, 1), numbers(9, 5), numbers(6, 4)],
    ['borde', numbers(1, 4), numbers(5, 9), numbers(4, 6)],
    ['borde', numbers(2, 2, 2), numbers(3, 3, 3), numbers(5, 5, 5)],
    ['borde', numbers(0), numbers(TRILLION), numbers(BILLION)],
    [
      'borde',
      numbers(0, 0, 0, 0, 0),
      numbers(1, 1, 1, 1, 1),
      numbers(BILLION, BILLION, BILLION, BILLION, BILLION),
    ],
    ['tipico', numbers(1, 2, 3), numbers(10, 9, 8), numbers(1, 2, 3)],
    ['tipico', numbers(1, 3, 5), numbers(3, 5, 7), numbers(9, 2, 4)],
    ['tipico', numbers(10, 0), numbers(20, 30), numbers(5, 6)],
    ['tipico', numbers(8, 1, 4), numbers(12, 5, 9), numbers(3, 10, 2)],
    ['tipico', numbers(1, 2, 6), numbers(4, 20, 9), numbers(50, 1, 10)],
    ['tipico', numbers(0, 1, 2, 3), numbers(9, 2, 3, 4), numbers(1, 7, 7, 7)],
    ['tipico', numbers(5, 0, 5), numbers(6, 5, 7), numbers(2, 8, 3)],
    ['tipico', numbers(7, 3, 1, 9), numbers(9, 7, 3, 11), numbers(4, 5, 6, 7)],
    ['tipico', numbers(2, 4, 6, 8), numbers(20, 18, 16, 14), numbers(3, 1, 4, 1)],
    ['tipico', numbers(0, 2, 2, 5), numbers(2, 5, 6, 8), numbers(10, 4, 4, 9)],
    ['tipico', numbers(1, 10, 20), numbers(2, 11, 21), numbers(5, 9, 7)],
    ['borde', numbers(TRILLION - 1, TRILLION - 2), numbers(TRILLION, TRILLION - 1), numbers(2, 3)],
    ['tipico', numbers(4, 1, 7, 2, 6), numbers(6, 8, 12, 3, 10), numbers(5, 1, 2, 9, 4)],
    ['tipico', numbers(3, 3, 8, 8), numbers(8, 8, 12, 13), numbers(6, 1, 5, 5)],
    ['tipico', numbers(12, 0, 6, 3, 9), numbers(15, 4, 10, 7, 13), numbers(8, 2, 8, 2, 8)],
    [
      'peor',
      numbersBy({
        count: PIECES,
        valueAt: (i) => i,
        rust: 'i',
        go: 'i',
        say: '200 000, uno por minuto desde el 0',
      }),
      numbersBy({
        count: PIECES,
        valueAt: (i) => TRILLION - i,
        rust: '1000000000000 - i',
        go: '1000000000000 - i',
        say: 'el primero en el 1 000 000 000 000 y cada uno un minuto antes que el anterior',
      }),
      numbersOf([[BILLION], PIECES]),
    ],
    [
      'peor',
      numbersBy({
        count: PIECES,
        valueAt: (i) => i * 5_000_000,
        rust: 'i * 5000000',
        go: 'i * 5000000',
        say: '200 000, uno cada 5 000 000 de minutos desde el 0',
      }),
      numbersBy({
        count: PIECES,
        valueAt: (i) => (i + 1) * 5_000_000,
        rust: '(i + 1) * 5000000',
        go: '(i + 1) * 5000000',
        say: 'cada uno cuando se pide el siguiente',
      }),
      numbersBy({
        count: PIECES,
        valueAt: (i) => (i % 1_000) + 1,
        rust: 'i % 1000 + 1',
        go: 'i%1000 + 1',
        say: '1, 2, 3 y así hasta 1 000, y vuelta a empezar',
      }),
    ],
    [
      'peor',
      numbersOf([[0], PIECES]),
      numbersOf([[TRILLION], PIECES]),
      numbersOf([[BILLION], PIECES]),
    ],
    [
      'peor',
      numbersBy({
        count: PIECES,
        valueAt: (i) => (PIECES - 1 - i) * 1_000,
        rust: '(199999 - i) * 1000',
        go: '(199999 - i) * 1000',
        say: '200 000, uno cada 1 000 minutos, del último al primero',
      }),
      numbersBy({
        count: PIECES,
        valueAt: (i) => (PIECES - 1 - i) * 1_000 + 1_000_000,
        rust: '(199999 - i) * 1000 + 1000000',
        go: '(199999-i)*1000 + 1000000',
        say: 'cada uno 1 000 000 de minutos después de pedirlo',
      }),
      numbersBy({
        count: PIECES,
        valueAt: () => 7,
        rust: 'i * 0 + 7',
        go: 'i*0 + 7',
        say: '7 cada uno',
      }),
    ],
  ],
});
