import { challenge } from './challenge.ts';
import { aNumber, number, numbers, numbersBy } from './inputs.ts';

const CARDS = 100_000;

const cards = (say: string, rust: string, go: string, valueAt: (index: number) => number) =>
  numbersBy({ count: CARDS, valueAt, rust, go, say });

const growing = cards('0, 1, 2… hasta 99 999', 'i', 'i', (i) => i);

const split = (drawers: number[][], at: number) => {
  const half = Math.floor(drawers[at].length / 2);
  drawers.splice(at + 1, 0, drawers[at].splice(half));
};

// B-Trees: how many drawers are left after filing card by card.
export default challenge<[readonly number[], number], number>({
  number: 412,
  rust: 'cuantos_cajones',
  go: 'cuantosCajones',
  wants: aNumber,
  oracle: (arriving, capacity) => {
    const drawers: number[][] = [[]];
    for (const card of arriving) {
      if (drawers.some((drawer) => drawer.includes(card))) continue;
      let chosen = 0;
      drawers.forEach((drawer, at) => {
        if (drawer.length > 0 && drawer[0] <= card) chosen = at;
      });
      drawers[chosen] = [...drawers[chosen], card].sort((one, other) => one - other);
      if (drawers[chosen].length > capacity) split(drawers, chosen);
    }
    return drawers.length;
  },
  quick: (arriving, capacity) => {
    // Looks for the drawer from the last one backwards, and remembers the cards apart.
    const filed = new Set<number>();
    const drawers: number[][] = [[]];
    for (const card of arriving) {
      if (filed.has(card)) continue;
      filed.add(card);
      let chosen = drawers.length - 1;
      while (chosen > 0 && drawers[chosen][0] > card) chosen -= 1;
      const drawer = drawers[chosen];
      let at = drawer.length;
      while (at > 0 && drawer[at - 1] > card) at -= 1;
      drawer.splice(at, 0, card);
      if (drawer.length > capacity) split(drawers, chosen);
    }
    return drawers.length;
  },
  random: (random) => [Array.from({ length: random(0, 14) }, () => random(0, 20)), random(2, 5)],
  say: (arriving, capacity) =>
    `${arriving === 'ninguno' ? 'No llega ninguna ficha' : `Las fichas llegan así: ${arriving}`}. En cada cajón entran ${capacity}`,
  cases: [
    ['ejemplo', numbers(10, 20, 30), number(4)],
    ['ejemplo', numbers(10, 20, 30), number(2)],
    ['ejemplo', numbers(40, 10, 30, 20), number(3)],
    ['borde', numbers(), number(3)],
    ['borde', numbers(7), number(2)],
    ['mejor', numbers(5, 8), number(2)],
    ['borde', numbers(1, 2, 3, 4), number(4)],
    ['borde', numbers(1, 2, 3, 4, 5), number(4)],
    ['borde', numbers(11, 27), number(2)],
    ['borde', numbers(5, 5, 5), number(2)],
    ['borde', numbers(18, 4, 18), number(2)],
    ['tipico', numbers(5, 19, 21, 5), number(3)],
    ['tipico', numbers(27, 5, 8, 8, 8), number(4)],
    ['borde', numbers(3, 10, 14, 30), number(2)],
    ['tipico', numbers(12, 5, 18, 4, 6, 15, 14), number(4)],
    ['tipico', numbers(21, 29, 16, 2), number(2)],
    ['tipico', numbers(16, 18, 17, 25, 2, 27), number(3)],
    ['tipico', numbers(15, 25, 30, 12, 4, 23, 3), number(4)],
    ['tipico', numbers(28, 17, 11, 13), number(2)],
    ['tipico', numbers(24, 16, 29, 15, 23, 5), number(3)],
    ['tipico', numbers(5, 27, 12, 26, 30, 19, 25), number(4)],
    ['tipico', numbers(90, 80, 70, 60, 50, 40, 30, 20, 10), number(3)],
    ['tipico', numbers(10, 20, 30, 40, 50, 60, 70, 80, 90), number(3)],
    ['tipico', numbers(50, 20, 80, 10, 30, 70, 90, 25, 27, 26), number(2)],
    ['borde', numbers(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11), number(5)],
    ['borde', numbers(10, 20, 30, 40, 0, 25, 25, 0), number(3)],
    ['borde', numbers(4_000_000_000, 0, 2_000_000_000), number(2)],
    ['borde', numbers(9, 8, 7, 6, 5, 4), number(1000)],
    ['tipico', numbers(33, 12, 47, 5, 29, 41, 18, 50, 2, 38, 24, 9), number(4)],
    ['peor', growing, number(2)],
    [
      'peor',
      cards('0, 1 000, 2 000… hasta 99 999 000', 'i * 1000', 'i * 1000', (i) => i * 1000),
      number(2),
    ],
    [
      'peor',
      cards('5, 12, 19… de 7 en 7, en total 100 000', 'i * 7 + 5', 'i*7 + 5', (i) => i * 7 + 5),
      number(3),
    ],
    [
      'peor',
      numbersBy({
        count: 50_000,
        valueAt: (i) => (i * 7919) % 50_000,
        rust: '(i * 7919) % 50000',
        go: '(i * 7919) % 50000',
        say: 'los números del 0 al 49 999, todos mezclados',
      }),
      number(2),
    ],
    [
      'peor',
      cards(
        '99 999, 99 998… bajando de a una hasta 0',
        '99999 - i',
        '99999 - i',
        (i) => 99_999 - i,
      ),
      number(1000),
    ],
    [
      'peor',
      cards(
        'del 0 al 999, una y otra vez, hasta completar 100 000 fichas',
        'i % 1000',
        'i % 1000',
        (i) => i % 1000,
      ),
      number(2),
    ],
  ],
});
