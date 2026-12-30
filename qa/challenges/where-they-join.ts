import { challenge } from './challenge.ts';
import { aNumber, number, numbers, numbersBy } from './inputs.ts';

const LINKS = 500_000;

// The list has one place more than links: place 0 is not used.
const chains = (nextOf: (link: number) => number, rust: string, go: string, say: string) =>
  numbersBy({
    count: LINKS + 1,
    valueAt: (i) => (i === 0 ? 0 : nextOf(i)),
    rust: `if i == 0 { 0 } else ${rust.startsWith('if') ? rust : `{ ${rust} }`}`,
    go: `func() int { if i == 0 { return 0 }; ${go} }()`,
    say: `500 000 eslabones: ${say}`,
  });

// Following the next one from 1, each 7919 numbers ahead, goes over all of them. It is cut
// after the first half: 242 082 is the last of that half and 492 082, the last of the second.
const stepped = (i: number) => ((i - 1 + 7919) % LINKS) + 1;

// A real chain: the first link that two chains share.
export default challenge<[readonly number[], number, number], number>({
  number: 420,
  rust: 'donde_se_juntan',
  go: 'dondeSeJuntan',
  wants: aNumber,
  oracle: (next, one, other) => {
    const chainFrom = (start: number) => {
      const links: number[] = [];
      for (let link = start; link !== 0; link = next[link]) links.push(link);
      return links;
    };
    const others = chainFrom(other);
    return chainFrom(one).find((link) => others.includes(link)) ?? 0;
  },
  quick: (next, one, other) => {
    // Once both have the same number of links ahead, they move together until they meet.
    const lengthFrom = (start: number) => {
      let length = 0;
      for (let link = start; link !== 0; link = next[link]) length += 1;
      return length;
    };
    let [a, b] = [one, other];
    let difference = lengthFrom(one) - lengthFrom(other);
    for (; difference > 0; difference -= 1) a = next[a];
    for (; difference < 0; difference += 1) b = next[b];
    while (a !== b) [a, b] = [next[a], next[b]];
    return a;
  },
  random: (random) => {
    const count = random(1, 8);
    const order = Array.from({ length: count }, (_, index) => index + 1);
    for (let index = count - 1; index > 0; index -= 1) {
      const swapped = random(0, index);
      [order[index], order[swapped]] = [order[swapped], order[index]];
    }
    const next = new Array<number>(count + 1).fill(0);
    order.forEach((link, index) => {
      if (index < count - 1 && random(0, 3) > 0) next[link] = order[random(index + 1, count - 1)];
    });
    return [next, random(1, count), random(1, count)];
  },
  say: (next, one, other) =>
    `Lista siguiente: ${next}. Las cadenas empiezan en el ${one} y en el ${other}`,
  cases: [
    ['ejemplo', numbers(0, 3, 3, 4, 0), number(1), number(2)],
    ['ejemplo', numbers(0, 2, 0, 4, 0), number(1), number(3)],
    ['ejemplo', numbers(0, 2, 3, 0, 5, 2), number(1), number(4)],
    ['mejor', numbers(0, 0), number(1), number(1)],
    ['borde', numbers(0, 0, 0), number(1), number(2)],
    ['borde', numbers(0, 2, 3, 0), number(1), number(1)],
    ['borde', numbers(0, 2, 3, 0), number(2), number(2)],
    ['borde', numbers(0, 2, 3, 0), number(1), number(3)],
    ['borde', numbers(0, 2, 3, 0), number(3), number(1)],
    ['borde', numbers(0, 2, 3, 0), number(1), number(2)],
    ['borde', numbers(0, 3, 3, 0), number(1), number(2)],
    ['borde', numbers(0, 0, 1, 1), number(2), number(3)],
    ['borde', numbers(0, 2, 0, 2), number(3), number(1)],
    ['tipico', numbers(0, 4, 5, 6, 7, 6, 7, 0), number(1), number(2)],
    ['tipico', numbers(0, 4, 5, 6, 7, 6, 7, 0), number(1), number(3)],
    ['tipico', numbers(0, 2, 3, 4, 5, 6, 0, 4), number(1), number(7)],
    ['tipico', numbers(0, 2, 3, 4, 5, 6, 0, 6), number(7), number(1)],
    ['borde', numbers(0, 0, 1, 2, 3, 4), number(5), number(2)],
    ['borde', numbers(0, 6, 5, 2, 3, 0, 4), number(1), number(5)],
    ['tipico', numbers(0, 5, 4, 8, 0, 2, 3, 1, 4), number(6), number(7)],
    ['tipico', numbers(0, 9, 9, 0, 1, 2, 4, 5, 6, 3), number(7), number(8)],
    ['tipico', numbers(0, 2, 0, 4, 5, 0, 7, 3), number(6), number(1)],
    ['tipico', numbers(0, 3, 4, 5, 6, 7, 8, 0, 0), number(1), number(2)],
    ['tipico', numbers(0, 7, 7, 7, 1, 4, 5, 0), number(6), number(3)],
    ['borde', numbers(0, 8, 1, 2, 3, 4, 5, 6, 0), number(7), number(1)],
    ['tipico', numbers(0, 4, 6, 1, 0, 2, 4, 3), number(7), number(5)],
    ['tipico', numbers(0, 0, 6, 6, 3, 3, 1, 2), number(4), number(7)],
    [
      'peor',
      chains(
        (i) => (i + 2 <= LINKS ? i + 2 : 0),
        'if i + 2 <= 500000 { i + 2 } else { 0 }',
        'if i+2 <= 500000 { return i + 2 }; return 0',
        'después de cada uno viene el que tiene dos números más, mientras exista',
      ),
      number(1),
      number(2),
    ],
    [
      'peor',
      chains(
        (i) => (i > 2 ? i - 2 : 0),
        'if i > 2 { i - 2 } else { 0 }',
        'return max(i-2, 0)',
        'después de cada uno viene el que tiene dos números menos, mientras exista',
      ),
      number(LINKS),
      number(LINKS - 1),
    ],
    [
      'peor',
      chains(
        (i) => (i === LINKS ? 0 : i === LINKS - 1 ? LINKS : i + 2),
        'if i == 500000 { 0 } else if i == 499999 { 500000 } else { i + 2 }',
        'if i == 500000 { return 0 }; return min(i+2, 500000)',
        'después de cada uno viene el que tiene dos números más, y tanto después del 499 999 como del 499 998 viene el 500 000, donde termina',
      ),
      number(1),
      number(2),
    ],
    [
      'peor',
      chains(
        (i) => (i === 492_082 ? 0 : i === 242_082 ? 492_082 : stepped(i)),
        'if i == 492082 { 0 } else if i == 242082 { 492082 } else { (i - 1 + 7919) % 500000 + 1 }',
        'if i == 492082 { return 0 }; if i == 242082 { return 492082 }; return (i-1+7919)%500000 + 1',
        'después de cada uno viene el que está 7919 más adelante, volviendo a contar desde el 1 al pasar el último, menos después del 242 082, que viene el 492 082, donde termina',
      ),
      number(1),
      number(250_001),
    ],
    [
      'peor',
      chains(
        (i) => (i === 492_082 || i === 242_082 ? 0 : stepped(i)),
        'if i == 492082 || i == 242082 { 0 } else { (i - 1 + 7919) % 500000 + 1 }',
        'if i == 492082 || i == 242082 { return 0 }; return (i-1+7919)%500000 + 1',
        'después de cada uno viene el que está 7919 más adelante, volviendo a contar desde el 1 al pasar el último, y las cadenas terminan en el 242 082 y en el 492 082',
      ),
      number(1),
      number(250_001),
    ],
  ],
});
