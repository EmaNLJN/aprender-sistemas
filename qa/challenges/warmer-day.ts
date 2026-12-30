import { challenge } from './challenge.ts';
import { aNumber, numbers, numbersBy, numbersOf } from './inputs.ts';

// A review: the longest wait for a warmer day.
export default challenge<[readonly number[]], number>({
  number: 407,
  rust: 'espera_mas_larga',
  go: 'esperaMasLarga',
  wants: aNumber,
  oracle: (days) =>
    days.reduce((longest, today, index) => {
      const wait = days.slice(index).findIndex((day) => day > today);
      return Math.max(longest, wait);
    }, 0),
  quick: (days) => {
    // From the warmest to the coldest: each day looks for the closest one, among those already placed.
    const next = new Map<number, number>();
    let longest = 0;
    for (let index = days.length - 1; index >= 0; index -= 1) {
      let at = index + 1;
      while (at < days.length && days[at] <= days[index]) at = next.get(at) ?? days.length;
      next.set(index, at);
      if (at < days.length) longest = Math.max(longest, at - index);
    }
    return longest;
  },
  random: (random) => [Array.from({ length: random(0, 10) }, () => random(-3, 4))],
  say: (days) => (days === 'ninguno' ? 'No hay ningún día' : `Las temperaturas son ${days}`),
  cases: [
    ['ejemplo', numbers(20, 18, 17, 22)],
    ['ejemplo', numbers(30, 25, 20)],
    ['ejemplo', numbers(15, 15, 16)],
    ['borde', numbers()],
    ['borde', numbers(25)],
    ['mejor', numbers(10, 11, 12, 13)],
    ['borde', numbers(20, 20, 20)],
    ['borde', numbers(20, 21)],
    ['borde', numbers(21, 20)],
    ['borde', numbers(20, 20, 21)],
    ['tipico', numbers(20, 19, 20, 21)],
    ['tipico', numbers(18, 25, 12, 14, 13, 30)],
    ['tipico', numbers(30, 10, 11, 9, 8, 12)],
    ['borde', numbers(-5, -7, -4)],
    ['borde', numbers(0, -1, 0, 1)],
    ['borde', numbers(-3, -3, -3, -2)],
    ['tipico', numbers(35, 20, 19, 18, 21, 34, 33, 36)],
    ['tipico', numbers(22, 21, 23, 20, 19, 18, 24)],
    ['tipico', numbers(12, 14, 13, 13, 13, 14, 15)],
    ['tipico', numbers(40, 1, 2, 1, 1, 1, 3, 39)],
    ['tipico', numbers(9, 8, 9, 8, 9, 10)],
    ['borde', numbers(50, 49, 48, 47, 50)],
    ['borde', numbers(49, 48, 47, 50, 50)],
    ['borde', numbers(-1_000_000_000, 1_000_000_000)],
    ['tipico', numbers(5, 3, 4, 2, 3, 1, 2, 6, 7)],
    [
      'peor',
      numbersBy({
        count: 300_000,
        valueAt: (index) => 300_000 - index,
        rust: '300000 - i',
        go: '300000 - i',
        say: '300 000 números, del 300 000 al 1',
      }),
    ],
    ['peor', numbersOf([[20], 299_999], [[21], 1])],
    ['peor', numbersOf([[20], 300_000])],
    ['peor', numbersOf([[30], 1], [[20], 299_998], [[31], 1])],
    ['peor', numbersOf([[25, 24], 149_999], [[26], 1])],
    [
      'peor',
      numbersBy({
        count: 300_000,
        valueAt: (index) => (index === 299_999 ? 1_000_000 : 300_000 - index),
        rust: 'if i == 299999 { 1000000 } else { 300000 - i }',
        go: 'max(300000-i, 1000000*(i/299999))',
        say: '300 000 números, del 300 000 al 2, y al final un 1 000 000',
      }),
    ],
  ],
});
