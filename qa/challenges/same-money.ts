import { challenge } from './challenge.ts';
import { aNumber, numbers, numbersOf } from './inputs.ts';

const LOT = 1_000_000_000_000;

// Hashing: the longest run of days that ends with the money it started with.
export default challenge<[readonly number[]], number>({
  number: 406,
  rust: 'racha_mas_larga',
  go: 'rachaMasLarga',
  wants: aNumber,
  oracle: (moves) => {
    let longest = 0;
    for (let from = 0; from < moves.length; from += 1)
      for (let to = from; to < moves.length; to += 1) {
        const total = moves.slice(from, to + 1).reduce((sum, move) => sum + move, 0);
        if (total === 0) longest = Math.max(longest, to - from + 1);
      }
    return longest;
  },
  quick: (moves) => {
    // Sorted by money, the days with the same one are together: the first and the last make the run.
    let money = 0n;
    const days = [{ money, day: 0 }];
    moves.forEach((move, index) => {
      money += BigInt(move);
      days.push({ money, day: index + 1 });
    });
    days.sort((one, other) =>
      one.money === other.money ? one.day - other.day : one.money < other.money ? -1 : 1,
    );
    let [longest, first] = [0, 0];
    days.forEach((day, index) => {
      if (day.money !== days[first].money) first = index;
      longest = Math.max(longest, day.day - days[first].day);
    });
    return longest;
  },
  random: (random) => [Array.from({ length: random(0, 12) }, () => random(-3, 3))],
  say: (moves) => (moves === 'ninguno' ? 'No hay ningún día' : `Los movimientos son ${moves}`),
  cases: [
    ['ejemplo', numbers(5, -2, -3, 4)],
    ['ejemplo', numbers(1, 2, 3)],
    ['ejemplo', numbers(4, 3, -3, 1, -1)],
    ['borde', numbers()],
    ['borde', numbers(0)],
    ['borde', numbers(7)],
    ['borde', numbers(0, 0, 0)],
    ['mejor', numbers(6, -6)],
    ['borde', numbers(3, 0, 4)],
    ['tipico', numbers(2, -2, 9, -9)],
    ['tipico', numbers(2, -2, 9, -8)],
    ['tipico', numbers(1, -1, 1, -1, 1)],
    ['tipico', numbers(5, 1, 2, -3, 5)],
    ['tipico', numbers(1, 2, -3, 3, -3)],
    ['borde', numbers(-4, 4)],
    ['borde', numbers(-1, -2, -3)],
    ['tipico', numbers(8, -3, -3, -2, 1, 1, -2)],
    ['tipico', numbers(1, 1, 1, -3, 7)],
    ['tipico', numbers(9, 1, 1, 1, -3)],
    ['borde', numbers(LOT, 1, -LOT)],
    ['borde', numbers(LOT, -LOT, 5)],
    ['tipico', numbers(0, 6, 0, -6, 0)],
    ['tipico', numbers(3, -1, -1, 4, -5, 2, 2)],
    ['tipico', numbers(10, -4, -4, 3, -5, 9, -9)],
    ['borde', numbers(2, 2, -4, 2, 2, -4, 1)],
    ['peor', numbersOf([[1], 200_000])],
    ['peor', numbersOf([[1], 100_000], [[-1], 100_000])],
    ['peor', numbersOf([[1, -1], 100_000])],
    ['peor', numbersOf([[LOT], 200_000])],
    ['peor', numbersOf([[1], 120_000], [[-1], 80_000])],
    ['peor', numbersOf([[0], 200_000])],
  ],
});
