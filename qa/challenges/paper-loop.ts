import { challenge } from './challenge.ts';
import { aNumber, numbers, numbersBy } from './inputs.ts';

const COUNT = 1_000_000;

const houses = (valueAt: (index: number) => number, rust: string, go: string, say: string) =>
  numbersBy({ count: COUNT, valueAt, rust, go, say: `1 000 000 de casas: ${say}` });

// Where does a piece of data live: how many houses the loop of papers has.
export default challenge<[readonly number[]], number>({
  number: 418,
  rust: 'casas_en_la_vuelta',
  go: 'casasEnLaVuelta',
  wants: aNumber,
  oracle: (papers) => {
    const visited: number[] = [];
    let house = 0;
    while (!visited.includes(house)) {
      visited.push(house);
      house = papers[house];
    }
    return visited.length - visited.indexOf(house);
  },
  quick: (papers) => {
    // Floyd: one walks a house per turn and the other two, so they meet inside the loop.
    let slow = papers[0];
    let fast = papers[papers[0]];
    while (slow !== fast) {
      slow = papers[slow];
      fast = papers[papers[fast]];
    }
    let count = 1;
    for (let house = papers[slow]; house !== slow; house = papers[house]) count += 1;
    return count;
  },
  random: (random) => {
    const count = random(1, 9);
    return [Array.from({ length: count }, () => random(0, count - 1))];
  },
  say: (papers) => `Papeles, desde la casa 0: ${papers}`,
  cases: [
    ['ejemplo', numbers(1, 2, 0)],
    ['ejemplo', numbers(1, 2, 3, 1)],
    ['ejemplo', numbers(2, 0, 3, 2)],
    ['mejor', numbers(0)],
    ['borde', numbers(1, 0)],
    ['borde', numbers(1, 1)],
    ['borde', numbers(0, 0)],
    ['borde', numbers(0, 2, 1)],
    ['borde', numbers(1, 2, 2)],
    ['borde', numbers(2, 1, 2)],
    ['borde', numbers(1, 2, 3, 3)],
    ['borde', numbers(1, 2, 3, 0)],
    ['borde', numbers(3, 0, 1, 2)],
    ['borde', numbers(1, 0, 3, 4, 2)],
    ['borde', numbers(2, 1, 3, 0)],
    ['tipico', numbers(1, 2, 3, 4, 2)],
    ['tipico', numbers(4, 0, 1, 2, 3)],
    ['tipico', numbers(3, 3, 3, 1)],
    ['tipico', numbers(2, 2, 4, 0, 1)],
    ['tipico', numbers(5, 4, 3, 2, 1, 0)],
    ['tipico', numbers(1, 3, 5, 2, 4, 4)],
    ['tipico', numbers(4, 2, 3, 1, 5, 2)],
    ['tipico', numbers(2, 5, 4, 1, 6, 3, 2)],
    ['borde', numbers(1, 2, 3, 4, 5, 6, 7, 6)],
    ['borde', numbers(7, 0, 1, 2, 3, 4, 5, 6)],
    ['tipico', numbers(6, 4, 7, 1, 2, 0, 3, 5, 8)],
    ['tipico', numbers(8, 8, 8, 8, 8, 8, 8, 8, 2)],
    [
      'peor',
      houses(
        (i) => (i + 1) % COUNT,
        '(i + 1) % 1000000',
        '(i + 1) % 1000000',
        'cada una lleva a la siguiente, y la última, a la 0',
      ),
    ],
    [
      'peor',
      houses(
        (i) => Math.min(i + 1, COUNT - 1),
        'if i == 999999 { 999999 } else { i + 1 }',
        'min(i+1, 999999)',
        'cada una lleva a la siguiente, y la última, a sí misma',
      ),
    ],
    [
      'peor',
      houses(
        (i) => (i === COUNT - 1 ? 500_000 : i + 1),
        'if i == 999999 { 500000 } else { i + 1 }',
        'func() int { if i == 999999 { return 500000 }; return i + 1 }()',
        'cada una lleva a la siguiente, y la última, a la 500 000',
      ),
    ],
    [
      'peor',
      houses(
        (i) => (i + 7919) % COUNT,
        '(i + 7919) % 1000000',
        '(i + 7919) % 1000000',
        'cada una lleva a la que está 7919 más adelante, y después de la última se sigue contando desde la 0',
      ),
    ],
    [
      'peor',
      houses(
        (i) => (i === COUNT - 1 ? COUNT - 3 : i + 1),
        'if i == 999999 { 999997 } else { i + 1 }',
        'func() int { if i == 999999 { return 999997 }; return i + 1 }()',
        'cada una lleva a la siguiente, y la última, a la 999 997',
      ),
    ],
  ],
});
