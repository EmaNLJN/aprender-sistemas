import { challenge } from './challenge.ts';
import { aNumber, pairs, thousands, type Input, type Pair } from './inputs.ts';

const MODULUS = 1_000_000_007n;
const BILLION = 1_000_000_000;

// The three orders: (1, n) adds, (2, n) opens a block, (3, 0) closes it.
const add = (amount: number): Pair => [1, amount];
const repeat = (times: number): Pair => [2, times];
const end: Pair = [3, 0];

const spoken = ([order, amount]: Pair) => `(${order}, ${thousands(amount)})`;

const orders = (...value: Pair[]): Input<readonly Pair[]> => ({
  ...pairs(...value),
  say: value.length === 0 ? 'ninguna' : value.map(spoken).join(', '),
});

// A long list, written as a few pieces that go many times each.
const pieces = (
  say: string,
  ...list: readonly (readonly [readonly Pair[], number])[]
): Input<readonly Pair[]> => {
  const written = (piece: readonly Pair[], write: (pair: Pair) => string) =>
    piece.map(write).join(', ');
  const rust = list.map(
    ([piece, count]) => `vec![${written(piece, ([a, b]) => `(${a}, ${b})`)}].repeat(${count})`,
  );
  const go = list.map(
    ([piece, count]) =>
      `slices.Repeat([][2]int{${written(piece, ([a, b]) => `{${a}, ${b}}`)}}, ${count})`,
  );
  return {
    value: list.flatMap(([piece, count]) => Array.from({ length: count }, () => piece).flat()),
    rust: `&[${rust.join(', ')}].concat()`,
    go: `slices.Concat(${go.join(', ')})`,
    say,
  };
};

export default challenge<[readonly Pair[]], number>({
  number: 424,
  rust: 'donde_queda',
  go: 'dondeQueda',
  wants: aNumber,
  oracle: (program) => {
    // What a block adds, with whole numbers: the remainder comes only at the very end.
    let next = 0;
    const block = (): bigint => {
      let total = 0n;
      while (next < program.length) {
        const [order, amount] = program[next];
        next += 1;
        if (order === 3) break;
        total += order === 1 ? BigInt(amount) : BigInt(amount) * block();
      }
      return total;
    };
    return Number(block() % MODULUS);
  },
  quick: (program) => {
    // Each sum counts as many times as all the blocks around it say, together.
    const factors = [1n];
    let total = 0n;
    for (const [order, amount] of program) {
      if (order === 1) total = (total + BigInt(amount) * factors[factors.length - 1]) % MODULUS;
      else if (order === 2) factors.push((factors[factors.length - 1] * BigInt(amount)) % MODULUS);
      else factors.pop();
    }
    return Number(total);
  },
  random: (random) => {
    const program: Pair[] = [];
    let open = 0;
    const amount = () => (random(0, 3) === 0 ? BILLION - random(0, 3) : random(0, 5));
    for (let step = random(0, 14); step > 0; step -= 1) {
      const order = random(1, open > 0 ? 3 : 2);
      program.push(order === 3 ? end : [order, amount()]);
      if (order === 2) open += 1;
      if (order === 3) open -= 1;
    }
    for (; open > 0; open -= 1) program.push(end);
    return [program];
  },
  say: (program) => `Órdenes: ${program}`,
  cases: [
    ['ejemplo', orders(add(5), add(3))],
    ['ejemplo', orders(repeat(3), add(2), end)],
    ['ejemplo', orders(add(1), repeat(2), add(10), repeat(3), add(1), end, end)],
    ['borde', orders()],
    ['mejor', orders(add(7))],
    ['borde', orders(add(0))],
    ['borde', orders(repeat(0), add(5), end)],
    ['borde', orders(repeat(5), end)],
    ['borde', orders(add(4), repeat(0), add(9), end, add(1))],
    ['borde', orders(repeat(1), add(9), end)],
    ['borde', orders(add(4), repeat(5), end, add(1))],
    ['tipico', orders(repeat(2), add(1), end, repeat(3), add(10), end)],
    ['tipico', orders(repeat(2), add(1), repeat(3), add(10), end, end)],
    ['tipico', orders(repeat(2), add(1), end, add(100), repeat(2), add(5), end)],
    ['tipico', orders(repeat(3), repeat(4), add(1), end, end)],
    ['tipico', orders(repeat(3), repeat(4), add(1), end, add(2), end)],
    ['tipico', orders(repeat(3), add(2), repeat(4), add(1), end, end, add(5))],
    ['borde', orders(repeat(4), repeat(0), add(8), end, add(1), end)],
    ['borde', orders(repeat(0), repeat(7), add(8), end, add(1), end, add(2))],
    ['tipico', orders(repeat(2), repeat(3), end, add(4), end)],
    ['borde', orders(add(BILLION), add(7))],
    ['borde', orders(add(BILLION), add(8))],
    ['tipico', orders(repeat(BILLION), add(1), end)],
    ['tipico', orders(repeat(BILLION), add(BILLION), end)],
    ['tipico', orders(repeat(BILLION), repeat(BILLION), add(1), end, end)],
    [
      'tipico',
      orders(repeat(BILLION), repeat(BILLION), repeat(BILLION), add(BILLION), end, end, end),
    ],
    [
      'borde',
      orders(
        repeat(BILLION),
        add(BILLION),
        end,
        repeat(BILLION),
        add(BILLION),
        end,
        repeat(BILLION),
        add(999),
        end,
      ),
    ],
    ['tipico', orders(repeat(1_000_000), repeat(1_000_000), add(3), end, end, add(5))],
    ['borde', orders(repeat(BILLION), repeat(BILLION), end, end, add(6))],
    ['tipico', orders(add(2), repeat(5), add(3), repeat(2), add(7), end, add(1), end, add(4))],
    [
      'peor',
      pieces(
        '299 999 órdenes: 149 999 bloques de 2 veces, uno adentro del otro, y en el medio, un (1, 1)',
        [[repeat(2)], 149_999],
        [[add(1)], 1],
        [[end], 149_999],
      ),
    ],
    [
      'peor',
      pieces(
        '299 999 órdenes: 149 999 bloques de 1 000 000 000 de veces, uno adentro del otro, y en el medio, un (1, 1 000 000 000)',
        [[repeat(BILLION)], 149_999],
        [[add(BILLION)], 1],
        [[end], 149_999],
      ),
    ],
    [
      'peor',
      pieces('100 000 bloques seguidos, cada uno de 1 000 000 000 de veces y con un (1, 7)', [
        [repeat(BILLION), add(7), end],
        100_000,
      ]),
    ],
    [
      'peor',
      pieces(
        '74 999 bloques de 3 veces, uno adentro del otro, y cada uno con un (1, 1) antes de cerrarse',
        [[repeat(3)], 74_999],
        [[add(1), end], 74_999],
      ),
    ],
    ['peor', pieces('300 000 órdenes, todas (1, 1 000 000 000)', [[add(BILLION)], 300_000])],
  ],
});
