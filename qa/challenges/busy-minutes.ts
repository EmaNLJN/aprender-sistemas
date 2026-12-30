import { challenge } from './challenge.ts';
import { aNumber, pairs, pairsBy, pairsOf, type Pair } from './inputs.ts';

// Lists: how many minutes of the day are taken by at least one meeting.
export default challenge<[readonly Pair[]], number>({
  number: 403,
  rust: 'minutos_ocupados',
  go: 'minutosOcupados',
  wants: aNumber,
  oracle: (meetings) => {
    // Only the edges matter: between two of them in a row, a minute is as busy as the first one.
    const edges = [...new Set(meetings.flat())].sort((one, other) => one - other);
    return edges.slice(1).reduce((busy, end, index) => {
      const start = edges[index];
      const taken = meetings.some(([from, to]) => from <= start && start < to);
      return taken ? busy + end - start : busy;
    }, 0);
  },
  quick: (meetings) => {
    // Counts how many are going on: the room is busy from the first that opens to the last that closes.
    const events = meetings
      .flatMap(([from, to]): Pair[] => [
        [from, 1],
        [to, -1],
      ])
      .sort((one, other) => one[0] - other[0] || other[1] - one[1]);
    let [open, since, busy] = [0, 0, 0];
    for (const [at, change] of events) {
      if (open === 0) since = at;
      open += change;
      if (open === 0) busy += at - since;
    }
    return busy;
  },
  random: (random) => [
    Array.from({ length: random(0, 7) }, (): Pair => {
      const from = random(0, 20);
      return [from, from + random(0, 8)];
    }),
  ],
  say: (meetings) => (meetings === 'ninguno' ? 'No hay ninguna reunión' : `Reuniones: ${meetings}`),
  cases: [
    ['ejemplo', pairs([10, 20], [15, 30])],
    ['ejemplo', pairs([30, 40], [10, 20])],
    ['ejemplo', pairs([10, 50], [20, 30])],
    ['borde', pairs()],
    ['mejor', pairs([5, 9])],
    ['borde', pairs([7, 7])],
    ['borde', pairs([10, 20], [20, 30])],
    ['borde', pairs([10, 20], [10, 20])],
    ['tipico', pairs([10, 20], [21, 30])],
    ['tipico', pairs([50, 60], [10, 20], [30, 40])],
    ['borde', pairs([10, 100], [20, 30], [40, 50])],
    ['tipico', pairs([10, 100], [20, 30], [90, 120])],
    ['tipico', pairs([1, 4], [2, 6], [8, 10], [15, 18])],
    ['borde', pairs([10, 20], [10, 40])],
    ['borde', pairs([10, 40], [30, 40])],
    ['tipico', pairs([5, 8], [1, 3], [2, 6])],
    ['borde', pairs([0, 1])],
    ['borde', pairs([0, 0], [5, 5])],
    ['tipico', pairs([10, 30], [15, 15], [40, 41])],
    ['tipico', pairs([9, 12], [3, 5], [4, 10], [20, 21], [20, 25])],
    ['borde', pairs([0, 4_000_000_000])],
    ['borde', pairs([3_999_999_999, 4_000_000_000], [0, 1])],
    ['tipico', pairs([1, 100], [2, 3], [4, 5], [99, 101])],
    ['tipico', pairs([6, 7], [4, 5], [2, 3], [0, 1])],
    ['tipico', pairs([1, 2], [2, 3], [3, 4], [6, 8])],
    [
      'peor',
      pairsBy({
        count: 200_000,
        valueAt: (i) => [i * 10, i * 10 + 5],
        rust: '(i * 10, i * 10 + 5)',
        go: '[2]int{i * 10, i*10 + 5}',
        say: '200 000 de 5 minutos, una cada 10, desde el minuto 0',
      }),
    ],
    [
      'peor',
      pairsBy({
        count: 200_000,
        valueAt: (i) => [(199_999 - i) * 10, (199_999 - i) * 10 + 5],
        rust: '((199999 - i) * 10, (199999 - i) * 10 + 5)',
        go: '[2]int{(199999 - i) * 10, (199999-i)*10 + 5}',
        say: '200 000 de 5 minutos, una cada 10, de la última a la primera',
      }),
    ],
    [
      'peor',
      pairsBy({
        count: 200_000,
        valueAt: (i) => [i, 4_000_000_000 - i],
        rust: '(i, 4000000000 - i)',
        go: '[2]int{i, 4000000000 - i}',
        say: '200 000, cada una un minuto más adentro que la anterior; la primera va de 0 a 4 000 000 000',
      }),
    ],
    ['peor', pairsOf([100, 200], 200_000)],
    [
      'peor',
      pairsBy({
        count: 200_000,
        valueAt: (i) => [i * 19_000, i * 19_000 + 30_000],
        rust: '(i * 19000, i * 19000 + 30000)',
        go: '[2]int{i * 19000, i*19000 + 30000}',
        say: '200 000 de 30 000 minutos, una cada 19 000, desde el minuto 0',
      }),
    ],
  ],
});
