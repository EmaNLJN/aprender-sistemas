import { challenge } from './challenge.ts';
import { aNumber, numbers, numbersBy, numbersOf, type Input } from './inputs.ts';

const LOWEST = -2_147_483_648;
const HIGHEST = 2_147_483_647;
const LENGTH = 600_001;
const GROUPS = 200_000;

const long = (
  valueAt: (i: number) => number,
  rust: string,
  go: string,
  say: string,
): Input<readonly number[]> => numbersBy({ count: LENGTH, valueAt, rust, go, say });

// Bits: every number comes three times but one, which comes alone.
export default challenge<[readonly number[]], number>({
  number: 432,
  rust: 'el_solitario',
  go: 'elSolitario',
  wants: aNumber,
  oracle: (all) => all.find((one) => all.filter((other) => other === one).length === 1)!,
  quick: (all) => {
    const counts = new Map<number, number>();
    for (const one of all) counts.set(one, (counts.get(one) ?? 0) + 1);
    return [...counts].find(([, count]) => count === 1)![0];
  },
  random: (random) => {
    const distinct = new Set<number>();
    for (let left = random(1, 5); left > 0; left -= 1) distinct.add(random(-9, 9));
    const [lonely, ...others] = distinct;
    const all = [lonely, ...others, ...others, ...others];
    for (let index = all.length - 1; index > 0; index -= 1) {
      const chosen = random(0, index);
      [all[index], all[chosen]] = [all[chosen], all[index]];
    }
    return [all];
  },
  say: (all) => `La lista es ${all}`,
  cases: [
    ['ejemplo', numbers(2, 2, 3, 2)],
    ['ejemplo', numbers(5, 8, 1, 5, 8, 5, 8)],
    ['ejemplo', numbers(7, 4, 4, 4)],
    ['mejor', numbers(9)],
    ['borde', numbers(0)],
    ['borde', numbers(1, 1, 1, 0)],
    ['borde', numbers(0, 0, 6, 0)],
    ['borde', numbers(-3, -3, -7, -3)],
    ['borde', numbers(4, 4, -4, 4)],
    ['borde', numbers(-1, 1, -1, -1)],
    ['borde', numbers(5, -5, 5, -5, 0, 5, -5)],
    ['borde', numbers(LOWEST)],
    ['borde', numbers(12, 12, LOWEST, 12)],
    ['borde', numbers(HIGHEST, 3, 3, 3)],
    ['borde', numbers(HIGHEST, HIGHEST, -1, HIGHEST)],
    ['borde', numbers(LOWEST, HIGHEST, LOWEST, LOWEST)],
    ['borde', numbersOf([[2_000_000_000], 3], [[5], 1])],
    ['tipico', numbers(1, 2, 3, 1, 2, 3, 1, 2, 3, 4)],
    ['tipico', numbers(10, 20, 30, 40, 30, 20, 10, 10, 20, 30)],
    ['tipico', numbers(6, 1, 6, 1, 6, 1, 7)],
    ['tipico', numbers(3, 5, 6, 3, 5, 3, 5)],
    ['tipico', numbers(1, 2, 4, 8, 1, 2, 8, 1, 2, 8)],
    ['tipico', numbers(100, -100, 100, 50, -100, 100, -100)],
    ['tipico', numbers(8, 9, 8, 9, 2, 8, 9)],
    ['tipico', numbers(-8, -9, -8, -9, -2, -8, -9)],
    ['tipico', numbers(1023, 1, 1024, 1023, 1024, 1023, 1024)],
    ['tipico', numbers(77, 33, 33, 77, 11, 33, 77)],
    [
      'peor',
      long(
        (i) => (i < 600_000 ? (i % GROUPS) - 100_000 : 1_000_000),
        'if i < 600000 { i % 200000 - 100000 } else { 1000000 }',
        'i%200000 - 100000 + 1100000*(i/600000)',
        '600 001 números: del -100 000 al 99 999, tres veces seguidas esa tanda, y al final un 1 000 000',
      ),
    ],
    [
      'peor',
      long(
        (i) => (i === 0 ? LOWEST : ((i - 1) % GROUPS) * 10_000 - 1_000_000_000),
        'if i == 0 { -2147483648 } else { (i - 1) % 200000 * 10000 - 1000000000 }',
        'func() int { if i == 0 { return -2147483648 }; return (i-1)%200000*10000 - 1000000000 }()',
        '600 001 números: primero -2 147 483 648, y después 200 000 distintos, de 10 000 en 10 000 desde -1 000 000 000, tres veces esa tanda',
      ),
    ],
    [
      'peor',
      long(
        (i) => (i === 300_000 ? 0 : ((i - Math.floor(i / 300_001)) % GROUPS) + 1),
        'if i == 300000 { 0 } else { (i - i / 300001) % 200000 + 1 }',
        'func() int { if i == 300000 { return 0 }; return (i-i/300001)%200000 + 1 }()',
        '600 001 números: del 1 al 200 000, tres veces esa tanda, y un 0 justo en el medio',
      ),
    ],
    [
      'peor',
      long(
        (i) => (i < 600_000 ? Math.floor(i / 3) + 1 : -1),
        'if i < 600000 { i / 3 + 1 } else { -1 }',
        'func() int { if i < 600000 { return i/3 + 1 }; return -1 }()',
        '600 001 números: 1, 1, 1, 2, 2, 2 y así hasta el 200 000, y al final un -1',
      ),
    ],
    [
      'peor',
      long(
        (i) => (i < 600_000 ? ((599_999 - i) % GROUPS) * -10_000 : HIGHEST),
        'if i < 600000 { (599999 - i) % 200000 * -10000 } else { 2147483647 }',
        'func() int { if i < 600000 { return (599999 - i) % 200000 * -10000 }; return 2147483647 }()',
        '600 001 números: 200 000 distintos, el 0 y negativos de 10 000 en 10 000, tres veces esa tanda, y al final 2 147 483 647',
      ),
    ],
  ],
});
