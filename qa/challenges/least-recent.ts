import { challenge } from './challenge.ts';
import { aNumber, number, numbers, numbersBy } from './inputs.ts';

const FRAMES = 100_000;

// Page replacement: how many faults there are when the least recently used page leaves.
export default challenge<[readonly number[], number], number>({
  number: 438,
  rust: 'faltas',
  go: 'faltas',
  wants: aNumber,
  oracle: (pages, frames) => {
    // The pages in memory, from the one that has gone longest without use to the latest one.
    let memory: number[] = [];
    let faults = 0;
    for (const page of pages) {
      if (!memory.includes(page)) faults += 1;
      memory = [...memory.filter((other) => other !== page), page].slice(-frames);
    }
    return faults;
  },
  quick: (pages, frames) => {
    // A page is still in memory when fewer than `frames` other pages were used since its last use.
    // A tree of sums marks the last use of each page, to count them without walking the requests.
    const marks = new Array<number>(pages.length + 1).fill(0);
    const mark = (position: number, change: number) => {
      for (let at = position; at <= pages.length; at += at & -at) marks[at] += change;
    };
    const marked = (upTo: number) => {
      let total = 0;
      for (let at = upTo; at > 0; at -= at & -at) total += marks[at];
      return total;
    };
    const lastUse = new Map<number, number>();
    let faults = 0;
    pages.forEach((page, index) => {
      const last = lastUse.get(page);
      if (last === undefined || marked(index) - marked(last) >= frames) faults += 1;
      if (last !== undefined) mark(last, -1);
      mark(index + 1, 1);
      lastUse.set(page, index + 1);
    });
    return faults;
  },
  random: (random) => [
    Array.from({ length: random(0, 16) }, () => random(0, random(1, 6))),
    random(1, 5),
  ],
  say: (pages, frames) =>
    `${pages === 'ninguno' ? 'No hay ningún pedido' : `Pedidos: ${pages}`}. Los marcos son ${frames}`,
  cases: [
    ['ejemplo', numbers(1, 2, 3, 1, 2, 3), number(3)],
    ['ejemplo', numbers(5, 6, 7, 5), number(2)],
    ['ejemplo', numbers(4, 4, 9, 4), number(2)],
    ['borde', numbers(), number(4)],
    ['mejor', numbers(8), number(1)],
    ['borde', numbers(3, 3, 3, 3, 3), number(1)],
    ['borde', numbers(1, 2, 1, 2), number(1)],
    ['borde', numbers(1, 2, 3), number(10)],
    ['borde', numbers(1, 2, 3, 3, 2, 1), number(3)],
    ['borde', numbers(0, 4_000_000_000, 0, 4_000_000_000), number(2)],
    ['borde', numbers(1, 2, 2, 2, 1), number(2)],
    ['tipico', numbers(1, 2, 1, 3, 1), number(2)],
    ['tipico', numbers(1, 2, 1, 3, 2), number(2)],
    ['tipico', numbers(1, 2, 3, 1, 4, 1), number(3)],
    ['tipico', numbers(1, 2, 3, 4, 1, 2, 3, 4), number(3)],
    ['tipico', numbers(1, 2, 3, 2, 1, 4, 2, 1), number(3)],
    ['tipico', numbers(7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2), number(3)],
    ['tipico', numbers(7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2), number(4)],
    ['tipico', numbers(1, 1, 2, 1, 1, 3, 1, 1, 2), number(2)],
    ['tipico', numbers(2, 3, 2, 1, 5, 2, 4, 5, 3, 2, 5, 2), number(3)],
    ['tipico', numbers(1, 2, 3, 4, 2, 1, 5, 6, 2, 1, 2, 3), number(4)],
    ['tipico', numbers(5, 4, 3, 2, 1, 5, 4, 3, 2, 1), number(5)],
    ['tipico', numbers(1, 2, 3, 1, 1, 1, 4, 1, 5, 1), number(2)],
    ['borde', numbers(9, 8, 9, 7, 9, 6, 9, 5, 9), number(2)],
    ['tipico', numbers(1, 2, 3, 2, 3, 2, 3, 1), number(2)],
    ['tipico', numbers(10, 20, 10, 30, 10, 20, 40, 10, 30), number(3)],
    [
      'peor',
      numbersBy({
        count: 300_000,
        valueAt: (i) => (i < 100_000 ? i : 40_000 + (i % 50_000)),
        rust: 'if i < 100000 { i } else { 40000 + i % 50000 }',
        go: 'func() int { if i < 100000 { return i }; return 40000 + i%50000 }()',
        say: '300 000: de la página 0 a la 99 999, y después cuatro vueltas de la 40 000 a la 89 999',
      }),
      number(FRAMES),
    ],
    [
      'peor',
      numbersBy({
        count: 300_000,
        valueAt: (i) => i % 100_001,
        rust: 'i % 100001',
        go: 'i % 100001',
        say: '300 000: de la página 0 a la 100 000, y otra vez desde la 0, una vuelta tras otra',
      }),
      number(FRAMES),
    ],
    [
      'peor',
      numbersBy({
        count: 300_000,
        valueAt: (i) => i % 100_000,
        rust: 'i % 100000',
        go: 'i % 100000',
        say: '300 000: tres vueltas de la página 0 a la 99 999',
      }),
      number(FRAMES),
    ],
    [
      'peor',
      numbersBy({
        count: 300_000,
        valueAt: (i) => i * 13_000,
        rust: 'i * 13000',
        go: 'i * 13000',
        say: '300 000, de 13 000 en 13 000 desde la página 0',
      }),
      number(FRAMES),
    ],
  ],
});
