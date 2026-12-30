import { challenge } from './challenge.ts';
import { numbers, numbersBy, numbersOf, yesOrNo } from './inputs.ts';

const SIGNS = 200_000;
const LOWEST = -2_147_483_648;
const HIGHEST = 2_147_483_647;

// One of the three lists of a big tree: place 0 and then the 200 000 signs.
const places = (say: string, rust: string, go: string, valueAt: (place: number) => number) =>
  numbersBy({ count: SIGNS + 1, valueAt, rust, go, say });

const none = numbersOf([[0], SIGNS + 1]);

const nextPlace = places(
  'cada cartel lleva al siguiente',
  'if i > 0 && i < 200000 { i + 1 } else { 0 }',
  'func() int { if i > 0 && i < 200000 { return i + 1 }; return 0 }()',
  (place) => (place > 0 && place < SIGNS ? place + 1 : 0),
);

const nextFromOdd = places(
  'los lugares impares llevan al siguiente',
  'if i % 2 == 1 && i < 200000 { i + 1 } else { 0 }',
  'func() int { if i%2 == 1 && i < 200000 { return i + 1 }; return 0 }()',
  (place) => (place % 2 === 1 && place < SIGNS ? place + 1 : 0),
);

const nextFromEven = places(
  'los lugares pares llevan al siguiente',
  'if i > 0 && i % 2 == 0 && i < 200000 { i + 1 } else { 0 }',
  'func() int { if i > 0 && i%2 == 0 && i < 200000 { return i + 1 }; return 0 }()',
  (place) => (place > 0 && place % 2 === 0 && place < SIGNS ? place + 1 : 0),
);

const closingIn = (place: number) =>
  place % 2 === 1 ? (place - 1) / 2 : place === 0 ? 0 : 1_000_000 - place / 2;

// Every cartel that hangs from one side, and from what hangs from it.
const allBelow = (from: number, left: readonly number[], right: readonly number[]) => {
  const found = from === 0 ? [] : [from];
  for (let next = 0; next < found.length; next += 1)
    for (const child of [left[found[next]], right[found[next]]]) if (child !== 0) found.push(child);
  return found;
};

// Search trees: whether every sign is where its number says.
export default challenge<[readonly number[], readonly number[], readonly number[]], boolean>({
  number: 409,
  rust: 'esta_ordenado',
  go: 'estaOrdenado',
  wants: yesOrNo,
  oracle: (value, left, right) =>
    value.every(
      (own, place) =>
        place === 0 ||
        (allBelow(left[place], left, right).every((other) => value[other] < own) &&
          allBelow(right[place], left, right).every((other) => value[other] > own)),
    ),
  quick: (value, left, right) => {
    // Read from left to right, the numbers of a sorted tree only go up.
    const pending: number[] = [];
    let previous = -Infinity;
    let place = 1;
    while (place !== 0 || pending.length > 0) {
      while (place !== 0) {
        pending.push(place);
        place = left[place];
      }
      const next = pending.pop() as number;
      if (value[next] <= previous) return false;
      previous = value[next];
      place = right[next];
    }
    return true;
  },
  random: (random) => {
    // Grows a tree place by place. Most numbers go where they belong, and a few do not.
    const value = [0, random(0, 12)];
    const left = [0, 0];
    const right = [0, 0];
    const count = random(1, 8);
    for (let place = 2; place <= count; place += 1) {
      let at = 1;
      const own = random(0, 12);
      let side = own < value[at] ? left : right;
      while (side[at] !== 0) {
        at = side[at];
        side = own < value[at] ? left : right;
      }
      side[at] = place;
      value.push(random(0, 9) === 0 ? random(0, 12) : own);
      left.push(0);
      right.push(0);
    }
    return [value, left, right];
  },
  say: (value, left, right) =>
    `Los números son ${value}. A la izquierda: ${left}. A la derecha: ${right}`,
  cases: [
    ['ejemplo', numbers(0, 10, 5, 15), numbers(0, 2, 0, 0), numbers(0, 3, 0, 0)],
    ['ejemplo', numbers(0, 10, 15, 5), numbers(0, 2, 0, 0), numbers(0, 3, 0, 0)],
    ['ejemplo', numbers(0, 1, 2, 3), numbers(0, 0, 0, 0), numbers(0, 2, 3, 0)],
    ['borde', numbers(0, 7), numbers(0, 0), numbers(0, 0)],
    ['mejor', numbers(0, 5, 3), numbers(0, 2, 0), numbers(0, 0, 0)],
    ['borde', numbers(0, 5, 5), numbers(0, 2, 0), numbers(0, 0, 0)],
    ['borde', numbers(0, 5, 5), numbers(0, 0, 0), numbers(0, 2, 0)],
    ['borde', numbers(0, LOWEST), numbers(0, 0), numbers(0, 0)],
    ['borde', numbers(0, HIGHEST), numbers(0, 0), numbers(0, 0)],
    ['borde', numbers(0, 0, LOWEST, HIGHEST), numbers(0, 2, 0, 0), numbers(0, 3, 0, 0)],
    ['borde', numbers(0, LOWEST, HIGHEST), numbers(0, 0, 0), numbers(0, 2, 0)],
    ['borde', numbers(0, HIGHEST, LOWEST), numbers(0, 2, 0), numbers(0, 0, 0)],
    ['borde', numbers(0, LOWEST, LOWEST), numbers(0, 0, 0), numbers(0, 2, 0)],
    ['tipico', numbers(0, 10, 5, 12), numbers(0, 2, 0, 0), numbers(0, 0, 3, 0)],
    ['tipico', numbers(0, 10, 15, 8), numbers(0, 0, 3, 0), numbers(0, 2, 0, 0)],
    ['borde', numbers(0, 10, 5, 10), numbers(0, 2, 0, 0), numbers(0, 0, 3, 0)],
    ['borde', numbers(0, 10, 15, 10), numbers(0, 0, 3, 0), numbers(0, 2, 0, 0)],
    [
      'tipico',
      numbers(0, 4, 2, 6, 1, 3, 5, 7),
      numbers(0, 2, 4, 6, 0, 0, 0, 0),
      numbers(0, 3, 5, 7, 0, 0, 0, 0),
    ],
    [
      'tipico',
      numbers(0, 4, 2, 6, 1, 5, 3, 7),
      numbers(0, 2, 4, 6, 0, 0, 0, 0),
      numbers(0, 3, 5, 7, 0, 0, 0, 0),
    ],
    ['tipico', numbers(0, -10, -20, -5), numbers(0, 2, 0, 0), numbers(0, 3, 0, 0)],
    ['tipico', numbers(0, 5, 0, 9), numbers(0, 2, 0, 0), numbers(0, 3, 0, 0)],
    ['tipico', numbers(0, 1, 9, 2, 8, 3), numbers(0, 0, 3, 0, 5, 0), numbers(0, 2, 0, 4, 0, 0)],
    ['tipico', numbers(0, 1, 9, 2, 8, 10), numbers(0, 0, 3, 0, 5, 0), numbers(0, 2, 0, 4, 0, 0)],
    [
      'tipico',
      numbers(0, 50, 30, 70, 20, 40, 45),
      numbers(0, 2, 4, 0, 0, 0, 0),
      numbers(0, 3, 5, 0, 0, 6, 0),
    ],
    [
      'tipico',
      numbers(0, 50, 30, 70, 20, 40, 55),
      numbers(0, 2, 4, 0, 0, 0, 0),
      numbers(0, 3, 5, 0, 0, 6, 0),
    ],
    [
      'tipico',
      numbers(0, 20, 40, 10, 30, 50, 15),
      numbers(0, 3, 4, 0, 0, 0, 0),
      numbers(0, 2, 5, 6, 0, 0, 0),
    ],
    [
      'tipico',
      numbers(0, 20, 40, 10, 30, 50, 25),
      numbers(0, 3, 4, 0, 0, 0, 0),
      numbers(0, 2, 5, 6, 0, 0, 0),
    ],
    ['tipico', numbers(0, 8, 3, 1, 6, 2), numbers(0, 2, 3, 0, 0, 0), numbers(0, 0, 4, 5, 0, 0)],
    ['borde', numbers(0, 3, 2, 1, 4), numbers(0, 2, 3, 0, 0), numbers(0, 0, 0, 4, 0)],
    [
      'peor',
      places('0 en el lugar 0, y después 1, 2, 3… hasta 200 000', 'i', 'i', (place) => place),
      none,
      nextPlace,
    ],
    [
      'peor',
      places(
        '0, -1, -2… hasta -200 000, cada número en el lugar de su mismo tamaño',
        '-i',
        '-i',
        (place) => (place === 0 ? 0 : -place),
      ),
      nextPlace,
      none,
    ],
    [
      'peor',
      places(
        '0 en el lugar 0; después, en los lugares impares, 0, 1, 2…, y en los pares, 999 999, 999 998…, cada vez más cerca unos de otros',
        'if i % 2 == 1 { (i - 1) / 2 } else if i == 0 { 0 } else { 1000000 - i / 2 }',
        'func() int { if i%2 == 1 { return (i - 1) / 2 }; if i == 0 { return 0 }; return 1000000 - i/2 }()',
        closingIn,
      ),
      nextFromEven,
      nextFromOdd,
    ],
    [
      'peor',
      places(
        '0 en el lugar 0; después, en los lugares impares, 0, 1, 2…, y en los pares, 999 999, 999 998…, salvo en el último, que tiene 2 000 000',
        'if i == 200000 { 2000000 } else if i % 2 == 1 { (i - 1) / 2 } else if i == 0 { 0 } else { 1000000 - i / 2 }',
        'func() int { if i == 200000 { return 2000000 }; if i%2 == 1 { return (i - 1) / 2 }; if i == 0 { return 0 }; return 1000000 - i/2 }()',
        (place) => (place === SIGNS ? 2_000_000 : closingIn(place)),
      ),
      nextFromEven,
      nextFromOdd,
    ],
    [
      'peor',
      places(
        '0 en el lugar 0, y desde el lugar 1, 200 000 seguidos que empiezan en -2 147 483 648',
        'if i == 0 { 0 } else { -2147483648 + (i - 1) }',
        'func() int { if i == 0 { return 0 }; return -2147483648 + (i - 1) }()',
        (place) => (place === 0 ? 0 : LOWEST + (place - 1)),
      ),
      none,
      nextPlace,
    ],
    [
      'peor',
      places(
        '0 en el lugar 0, y desde el lugar 1, 200 000 seguidos que bajan desde 2 147 483 647',
        'if i == 0 { 0 } else { 2147483647 - (i - 1) }',
        'func() int { if i == 0 { return 0 }; return 2147483647 - (i - 1) }()',
        (place) => (place === 0 ? 0 : HIGHEST - (place - 1)),
      ),
      nextPlace,
      none,
    ],
  ],
});
