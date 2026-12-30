import { challenge } from './challenge.ts';
import { aNumber, pairs, pairsBy, pairsOf, thousands, type Input, type Pair } from './inputs.ts';

type Pairs = Input<readonly Pair[]>;

const told = (input: Pairs, say: string): Pairs => ({ ...input, say });

const listed = (all: readonly Pair[], one: (pair: Pair) => string) =>
  all.length === 0 ? 'no hay' : all.map(one).join('; ');

const zones = (...all: Pair[]) =>
  told(
    pairs(...all),
    listed(all, ([from, to]) => `de ${thousands(from)} a ${thousands(to)}`),
  );

const requests = (...all: Pair[]) =>
  told(
    pairs(...all),
    listed(all, ([from, count]) => `${thousands(count)} desde el ${thousands(from)}`),
  );

const MANY = 100_000;

const spacedZones = pairsBy({
  count: MANY,
  valueAt: (i) => [i * 10, i * 10 + 5],
  rust: '(i * 10, i * 10 + 5)',
  go: '[2]int{i * 10, i*10 + 5}',
  say: '100 000, de 5 lugares cada una, una cada 10, desde el 0',
});

const gluedZones = pairsBy({
  count: MANY,
  valueAt: (i) => [i * 10, i * 10 + 10],
  rust: '(i * 10, i * 10 + 10)',
  go: '[2]int{i * 10, i*10 + 10}',
  say: '100 000, de 10 lugares cada una, pegadas, desde el 0',
});

// Kernel: how many requests ask only for places that belong to the program.
export default challenge<[readonly Pair[], readonly Pair[]], number>({
  number: 429,
  rust: 'pedidos_buenos',
  go: 'pedidosBuenos',
  wants: aNumber,
  oracle: (areas, asked) =>
    // Zones do not overlap: a request is good when what it shares with them adds up to all of it.
    asked.filter(([from, count]) => {
      const owned = areas.reduce(
        (sum, [start, end]) =>
          sum + Math.max(0, Math.min(end, from + count) - Math.max(start, from)),
        0,
      );
      return owned === count;
    }).length,
  quick: (areas, asked) => {
    // Takes the requests from left to right, while it walks the runs of glued zones only once.
    let [accepted, next, runStart, runEnd] = [0, 0, -1, -1];
    for (const [from, count] of [...asked].sort((one, other) => one[0] - other[0])) {
      while (next < areas.length && (areas[next][0] <= from || areas[next][0] === runEnd)) {
        if (areas[next][0] !== runEnd) runStart = areas[next][0];
        runEnd = areas[next][1];
        next += 1;
      }
      const inside = next > 0 && from >= runStart && from + count <= runEnd;
      if (count === 0 || inside) accepted += 1;
    }
    return accepted;
  },
  random: (random) => {
    const areas: Pair[] = [];
    let at = random(0, 3);
    for (let left = random(0, 4); left > 0; left -= 1) {
      const end = at + random(1, 5);
      areas.push([at, end]);
      at = end + (random(0, 1) === 0 ? 0 : random(1, 4));
    }
    const asked = Array.from({ length: random(0, 6) }, (): Pair => [
      random(0, at + 3),
      random(0, 8),
    ]);
    return [areas, asked];
  },
  say: (areas, asked) => `Zonas: ${areas}. Pedidos: ${asked}`,
  cases: [
    ['ejemplo', zones([10, 20], [30, 40]), requests([12, 5], [25, 3], [35, 10])],
    ['ejemplo', zones([100, 200]), requests([150, 10], [90, 20], [110, 1], [300, 4])],
    ['ejemplo', zones([1, 8], [50, 60]), requests([2, 3], [52, 2], [20, 4])],
    ['mejor', zones([0, 10]), requests()],
    ['borde', zones(), requests([0, 1], [5, 3])],
    ['borde', zones(), requests([0, 0], [7, 0])],
    ['borde', zones(), requests()],
    ['borde', zones([10, 20]), requests([15, 0], [50, 0], [20, 0])],
    ['borde', zones([10, 20]), requests([15, 5])],
    ['borde', zones([10, 20]), requests([15, 6])],
    ['borde', zones([10, 20]), requests([10, 10])],
    ['borde', zones([10, 20]), requests([9, 2])],
    ['borde', zones([10, 20]), requests([20, 1])],
    ['borde', zones([10, 20]), requests([19, 1])],
    ['borde', zones([10, 20], [20, 30]), requests([15, 10])],
    ['borde', zones([10, 20], [20, 30]), requests([20, 5])],
    ['tipico', zones([10, 20], [21, 30]), requests([15, 10])],
    ['borde', zones([0, 5], [5, 9], [9, 12], [12, 20]), requests([0, 20], [1, 18], [0, 21])],
    ['tipico', zones([0, 5], [5, 9], [15, 20]), requests([3, 6], [3, 13], [16, 4], [9, 1])],
    ['tipico', zones([10, 20], [30, 40]), requests([10, 30], [15, 20], [30, 10])],
    ['tipico', zones([5, 6], [7, 8], [9, 10]), requests([5, 1], [6, 1], [7, 1], [8, 1], [9, 1])],
    ['tipico', zones([100, 200]), requests([100, 1], [100, 1], [100, 101], [100, 100])],
    [
      'tipico',
      zones([4, 8], [8, 16], [32, 64]),
      requests([40, 8], [4, 12], [0, 4], [12, 8], [63, 1]),
    ],
    ['borde', zones([0, 1]), requests([0, 1], [0, 2], [1, 1])],
    ['borde', zones([0, 4_000_000_000]), requests([0, 4_000_000_000])],
    ['borde', zones([0, 4_000_000_000]), requests([3_000_000_000, 2_000_000_000])],
    [
      'borde',
      zones([3_999_999_000, 4_000_000_000]),
      requests([3_999_999_999, 1], [4_000_000_000, 4_000_000_000], [3_999_999_000, 1000]),
    ],
    [
      'borde',
      zones([0, 1_000_000], [3_000_000_000, 4_000_000_000]),
      requests([4_000_000_000, 294_967_297], [3_500_000_000, 500_000_000], [0, 4_000_000_000]),
    ],
    [
      'peor',
      spacedZones,
      told(
        pairsBy({
          count: MANY,
          valueAt: (i) => [999_990 - (i % 100) * 10, 5],
          rust: '(999990 - (i % 100) * 10, 5)',
          go: '[2]int{999990 - (i%100)*10, 5}',
          say: '',
        }),
        '100 000, cada uno de 5 lugares, justo sobre una de las últimas 100 zonas',
      ),
    ],
    [
      'peor',
      spacedZones,
      told(
        pairsOf([999_990, 6], MANY),
        '100 000 iguales: 6 desde el 999 990, que es donde empieza la última zona',
      ),
    ],
    [
      'peor',
      spacedZones,
      told(
        pairsBy({
          count: MANY,
          valueAt: (i) => [(i % 100) * 10, 5],
          rust: '((i % 100) * 10, 5)',
          go: '[2]int{(i % 100) * 10, 5}',
          say: '',
        }),
        '100 000, cada uno de 5 lugares, justo sobre una de las primeras 100 zonas',
      ),
    ],
    [
      'peor',
      spacedZones,
      told(
        pairsBy({
          count: MANY,
          valueAt: (i) => [999_000 + (i % 100), 4_000_000_000],
          rust: '(999000 + (i % 100), 4000000000)',
          go: '[2]int{999000 + (i % 100), 4000000000}',
          say: '',
        }),
        '100 000, de 4 000 000 000 lugares cada uno, desde el 999 000 hasta el 999 099',
      ),
    ],
    [
      'peor',
      gluedZones,
      told(
        pairsBy({
          count: MANY,
          valueAt: (i) => [i % 10, 999_990],
          rust: '(i % 10, 999990)',
          go: '[2]int{i % 10, 999990}',
          say: '',
        }),
        '100 000, de 999 990 lugares cada uno, desde el 0 hasta el 9',
      ),
    ],
  ],
});
