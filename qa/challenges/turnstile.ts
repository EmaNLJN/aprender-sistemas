import { challenge } from './challenge.ts';
import { aNumber, number, numbers, numbersBy } from './inputs.ts';

const arrivals = (perMinute: number, say: string) =>
  numbersBy({
    count: 1_000_000,
    valueAt: (index) => Math.floor(index / perMinute),
    rust: perMinute === 1 ? 'i' : `i / ${perMinute}`,
    go: perMinute === 1 ? 'i' : `i / ${perMinute}`,
    say,
  });
const oneByOne = arrivals(1, '0, 1, 2… hasta el 999 999, una persona por minuto');

// Queues: how many people get into the pool.
export default challenge<[readonly number[], number, number], number>({
  number: 405,
  rust: 'cuantos_entran',
  go: 'cuantosEntran',
  wants: aNumber,
  oracle: (times, room, turn) => {
    const inside: number[] = [];
    for (const time of times)
      if (inside.filter((entered) => time < entered + turn).length < room) inside.push(time);
    return inside.length;
  },
  quick: (times, room, turn) => {
    // Whoever got in `room` places before decides alone: those who got in are in order.
    const inside: number[] = [];
    for (const time of times) {
      const before = inside.length - room;
      if (room > 0 && (before < 0 || time - inside[before] >= turn)) inside.push(time);
    }
    return inside.length;
  },
  random: (random) => {
    const times = Array.from({ length: random(0, 12) }, () => random(0, 20));
    return [times.sort((one, other) => one - other), random(0, 4), random(1, 8)];
  },
  say: (times, room, turn) =>
    `${times === 'ninguno' ? 'No llega nadie' : `Llegan en los minutos ${times}`}. El cupo es ${room} y el turno, ${turn}`,
  cases: [
    ['ejemplo', numbers(1, 2, 3, 11), number(2), number(10)],
    ['ejemplo', numbers(1, 1, 1), number(2), number(10)],
    ['ejemplo', numbers(5, 6, 14, 15), number(1), number(10)],
    ['borde', numbers(), number(3), number(10)],
    ['borde', numbers(0), number(1), number(1)],
    ['borde', numbers(7, 8, 9), number(0), number(10)],
    ['mejor', numbers(1, 2, 3), number(5), number(10)],
    ['borde', numbers(0, 10), number(1), number(10)],
    ['borde', numbers(0, 9), number(1), number(10)],
    ['borde', numbers(0, 9, 10), number(1), number(10)],
    ['borde', numbers(4, 4, 4, 4), number(1), number(1)],
    ['borde', numbers(4, 5, 6, 7), number(1), number(1)],
    ['borde', numbers(0, 1, 2, 3), number(1), number(3)],
    ['tipico', numbers(1, 2, 3, 4, 5, 6, 7), number(2), number(3)],
    ['tipico', numbers(1, 1, 2, 2, 3, 3), number(2), number(2)],
    ['tipico', numbers(1, 5, 9, 10, 11, 14, 15, 19, 20), number(3), number(10)],
    ['tipico', numbers(2, 3, 4, 12, 12, 13), number(2), number(10)],
    ['tipico', numbers(0, 0, 5, 5, 10, 10, 15), number(2), number(10)],
    ['borde', numbers(3_999_999_999, 4_000_000_000), number(1), number(1_000_000_000)],
    [
      'borde',
      numbers(0, 999_999_999, 1_000_000_000, 4_000_000_000),
      number(1),
      number(1_000_000_000),
    ],
    ['borde', numbers(0, 1, 2), number(1), number(1_000_000_000)],
    ['borde', numbers(4_000_000_000, 4_000_000_000), number(1), number(1)],
    ['tipico', numbers(10, 20, 30, 40, 50), number(1), number(15)],
    ['tipico', numbers(10, 20, 30, 40, 50), number(1), number(20)],
    ['tipico', numbers(1, 2, 2, 2, 3, 8, 8, 9), number(3), number(7)],
    ['peor', oneByOne, number(1_000_000), number(1_000_000_000)],
    ['peor', oneByOne, number(400_000), number(500_000)],
    ['peor', oneByOne, number(1), number(1)],
    ['peor', arrivals(1000, '0 a 999, mil personas en cada uno'), number(400_000), number(600)],
    [
      'peor',
      numbersBy({
        count: 1_000_000,
        valueAt: () => 0,
        rust: 'i * 0',
        go: 'i * 0',
        say: '0, un millón de personas juntas',
      }),
      number(1),
      number(1_000_000_000),
    ],
  ],
});
