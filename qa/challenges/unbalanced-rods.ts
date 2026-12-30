import { challenge } from './challenge.ts';
import { aNumber, numbers, numbersBy, numbersOf, type Input, type Pair } from './inputs.ts';

const RODS = 300_000;

// The two lists of a small mobile, written as what hangs from each rod, from rod 1 on.
const rods = (...below: readonly Pair[]): [Input<readonly number[]>, Input<readonly number[]>] => [
  numbers(0, ...below.map(([left]) => left)),
  numbers(0, ...below.map(([, right]) => right)),
];

const places = (say: string, rust: string, go: string, valueAt: (place: number) => number) =>
  numbersBy({ count: RODS + 1, valueAt, rust, go, say });

const none = numbersOf([[0], RODS + 1]);

const nextPlace = places(
  'de cada varilla cuelga la siguiente',
  'if i > 0 && i < 300000 { i + 1 } else { 0 }',
  'func() int { if i > 0 && i < 300000 { return i + 1 }; return 0 }()',
  (place) => (place > 0 && place < RODS ? place + 1 : 0),
);

const childAt = (place: number, child: number) => (place > 0 && child <= RODS ? child : 0);

// Levels below each rod, walking down one level at a time.
const levels = (rod: number, left: readonly number[], right: readonly number[]) => {
  let height = 0;
  let level = rod === 0 ? [] : [rod];
  while (level.length > 0) {
    height += 1;
    level = level.flatMap((one) => [left[one], right[one]].filter((child) => child !== 0));
  }
  return height;
};

// Balance: how many rods of a mobile have one side much taller than the other.
export default challenge<[readonly number[], readonly number[]], number>({
  number: 410,
  rust: 'varillas_torcidas',
  go: 'varillasTorcidas',
  wants: aNumber,
  oracle: (left, right) =>
    left.filter(
      (_, rod) =>
        rod > 0 && Math.abs(levels(left[rod], left, right) - levels(right[rod], left, right)) > 1,
    ).length,
  quick: (left, right) => {
    // Takes off the mobile, one by one, the rods that have nothing left hanging.
    const holder = left.map(() => 0);
    const waiting = left.map((_, rod) => Number(left[rod] !== 0) + Number(right[rod] !== 0));
    for (let rod = 1; rod < left.length; rod += 1)
      for (const child of [left[rod], right[rod]]) if (child !== 0) holder[child] = rod;
    const height = left.map(() => 0);
    const ready = waiting.flatMap((count, rod) => (rod > 0 && count === 0 ? [rod] : []));
    let twisted = 0;
    while (ready.length > 0) {
      const rod = ready.pop() as number;
      const [one, other] = [height[left[rod]], height[right[rod]]];
      height[rod] = 1 + Math.max(one, other);
      if (one - other > 1 || other - one > 1) twisted += 1;
      const above = holder[rod];
      if (above === 0) continue;
      waiting[above] -= 1;
      if (waiting[above] === 0) ready.push(above);
    }
    return twisted;
  },
  random: (random) => {
    const left = [0];
    const right = [0];
    const count = random(0, 11);
    for (let rod = 1; rod <= count; rod += 1) {
      left.push(0);
      right.push(0);
      if (rod === 1) continue;
      const free: [number[], number][] = [];
      for (let above = 1; above < rod; above += 1)
        for (const side of [left, right]) if (side[above] === 0) free.push([side, above]);
      // Leaning to the last rods makes uneven mobiles.
      const [side, above] = free[Math.max(random(0, free.length - 1), random(0, free.length - 1))];
      side[above] = rod;
    }
    return [left, right];
  },
  say: (left, right) => `A la izquierda: ${left}. A la derecha: ${right}`,
  cases: [
    ['ejemplo', ...rods([2, 3], [0, 0], [0, 0])],
    ['ejemplo', ...rods([0, 2], [0, 3], [0, 0])],
    ['ejemplo', ...rods([2, 0], [3, 0], [4, 0], [0, 0])],
    ['borde', ...rods()],
    ['borde', ...rods([0, 0])],
    ['mejor', ...rods([2, 0], [0, 0])],
    ['borde', ...rods([0, 2], [3, 0], [0, 0])],
    ['borde', ...rods([2, 3], [4, 0], [0, 0], [0, 0])],
    ['borde', ...rods([2, 3], [4, 0], [0, 0], [5, 0], [0, 0])],
    ['tipico', ...rods([2, 3], [4, 5], [6, 7], [0, 0], [0, 0], [0, 0], [0, 0])],
    ['borde', ...rods([2, 3], [4, 0], [0, 5], [6, 0], [0, 7], [0, 0], [0, 0])],
    ['borde', ...rods([2, 3], [4, 5], [0, 0], [6, 7], [8, 9], [0, 0], [0, 0], [0, 0], [0, 0])],
    ['tipico', ...rods([2, 3], [4, 5], [6, 0], [7, 0], [0, 0], [0, 0], [0, 0])],
    ['tipico', ...rods([2, 3], [4, 5], [6, 7], [8, 0], [0, 0], [0, 0], [0, 0], [0, 0])],
    [
      'borde',
      ...rods(
        [2, 3],
        [4, 5],
        [6, 7],
        [8, 0],
        [9, 0],
        [10, 0],
        [0, 0],
        [11, 0],
        [0, 0],
        [0, 0],
        [0, 0],
      ),
    ],
    [
      'tipico',
      ...rods(
        [2, 3],
        [4, 5],
        [6, 0],
        [7, 8],
        [9, 0],
        [10, 0],
        [11, 0],
        [0, 0],
        [0, 0],
        [0, 0],
        [0, 0],
      ),
    ],
    ['borde', ...rods([2, 3], [4, 5], [6, 0], [0, 0], [0, 0], [0, 0])],
    ['tipico', ...rods([2, 3], [4, 0], [0, 0], [5, 6], [0, 0], [0, 0])],
    ['tipico', ...rods([2, 0], [3, 4], [0, 0], [0, 0])],
    ['tipico', ...rods([3, 2], [0, 0], [4, 0], [5, 0], [0, 0])],
    ['tipico', ...rods([0, 2], [3, 4], [5, 6], [7, 8], [0, 0], [0, 0], [0, 0], [0, 0])],
    ['tipico', ...rods([2, 3], [4, 0], [5, 0], [6, 0], [0, 7], [0, 0], [0, 0])],
    ['tipico', ...rods([2, 3], [0, 0], [4, 5], [0, 0], [6, 7], [0, 0], [8, 9], [0, 0], [0, 0])],
    [
      'tipico',
      ...rods([2, 3], [4, 5], [6, 7], [8, 9], [10, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]),
    ],
    ['tipico', ...rods([2, 0], [3, 4], [5, 0], [0, 0], [0, 6], [0, 0])],
    ['tipico', ...rods([2, 3], [0, 4], [5, 0], [0, 6], [7, 0], [0, 0], [0, 0])],
    ['borde', ...rods([2, 6], [3, 0], [4, 5], [0, 0], [0, 0], [7, 0], [8, 9], [0, 0], [0, 0])],
    ['peor', none, nextPlace],
    ['peor', nextPlace, none],
    [
      'peor',
      places(
        'de cada lugar i cuelga el 2 * i, si no pasa de 300 000',
        'if i > 0 && 2 * i <= 300000 { 2 * i } else { 0 }',
        'func() int { if i > 0 && 2*i <= 300000 { return 2 * i }; return 0 }()',
        (place) => childAt(place, 2 * place),
      ),
      places(
        'de cada lugar i cuelga el 2 * i + 1, si no pasa de 300 000',
        'if i > 0 && 2 * i + 1 <= 300000 { 2 * i + 1 } else { 0 }',
        'func() int { if i > 0 && 2*i+1 <= 300000 { return 2*i + 1 }; return 0 }()',
        (place) => childAt(place, 2 * place + 1),
      ),
    ],
    [
      'peor',
      places(
        'de la 1 cuelga la 2, y de cada una de las demás, la que tiene dos lugares más',
        'if i == 1 { 2 } else if i >= 2 && i + 2 <= 300000 { i + 2 } else { 0 }',
        'func() int { if i == 1 { return 2 }; if i >= 2 && i+2 <= 300000 { return i + 2 }; return 0 }()',
        (place) => (place === 1 ? 2 : place >= 2 ? childAt(place, place + 2) : 0),
      ),
      places(
        'sólo de la 1 cuelga algo: la 3',
        'if i == 1 { 3 } else { 0 }',
        'func() int { if i == 1 { return 3 }; return 0 }()',
        (place) => (place === 1 ? 3 : 0),
      ),
    ],
    [
      'peor',
      places(
        'de cada lugar impar cuelga el siguiente',
        'if i % 2 == 1 && i < 300000 { i + 1 } else { 0 }',
        'func() int { if i%2 == 1 && i < 300000 { return i + 1 }; return 0 }()',
        (place) => (place % 2 === 1 ? childAt(place, place + 1) : 0),
      ),
      places(
        'de cada lugar impar cuelga el que está dos lugares más adelante',
        'if i % 2 == 1 && i + 2 <= 300000 { i + 2 } else { 0 }',
        'func() int { if i%2 == 1 && i+2 <= 300000 { return i + 2 }; return 0 }()',
        (place) => (place % 2 === 1 ? childAt(place, place + 2) : 0),
      ),
    ],
  ],
});
