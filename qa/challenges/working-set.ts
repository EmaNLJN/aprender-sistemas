import { challenge } from './challenge.ts';
import { aNumber, number, numbers, numbersBy, numbersOf } from './inputs.ts';

const HALF = 100_000;

// Virtual memory: the longest run of requests whose pages all fit in the frames.
export default challenge<[readonly number[], number], number>({
  number: 437,
  rust: 'tramo_mas_largo',
  go: 'tramoMasLargo',
  wants: aNumber,
  oracle: (pages, frames) => {
    let longest = 0;
    for (let from = 0; from < pages.length; from += 1)
      for (let to = from; to < pages.length; to += 1)
        if (new Set(pages.slice(from, to + 1)).size <= frames)
          longest = Math.max(longest, to - from + 1);
    return longest;
  },
  quick: (pages, frames) => {
    // If a length fits somewhere, every shorter one fits too: looks for the last one that does.
    const fits = (length: number) => {
      const inside = new Map<number, number>();
      return pages.some((page, index) => {
        inside.set(page, (inside.get(page) ?? 0) + 1);
        if (index >= length) {
          const left = pages[index - length];
          const rest = (inside.get(left) ?? 0) - 1;
          if (rest === 0) inside.delete(left);
          else inside.set(left, rest);
        }
        return index + 1 >= length && inside.size <= frames;
      });
    };
    let [yes, no] = [0, pages.length + 1];
    while (no - yes > 1) {
      const middle = Math.floor((yes + no) / 2);
      if (fits(middle)) yes = middle;
      else no = middle;
    }
    return yes;
  },
  random: (random) => [
    Array.from({ length: random(0, 14) }, () => random(0, random(1, 5))),
    random(0, 5),
  ],
  say: (pages, frames) =>
    `${pages === 'ninguno' ? 'No hay ningún pedido' : `Pedidos: ${pages}`}. Los marcos son ${frames}`,
  cases: [
    ['ejemplo', numbers(1, 2, 1, 3), number(2)],
    ['ejemplo', numbers(5, 5, 6, 7, 7, 7), number(1)],
    ['ejemplo', numbers(4, 8, 4, 8), number(2)],
    ['borde', numbers(), number(3)],
    ['borde', numbers(1, 2, 3), number(0)],
    ['borde', numbers(), number(0)],
    ['mejor', numbers(9), number(1)],
    ['borde', numbers(1, 2, 3), number(10)],
    ['borde', numbers(1, 2, 3), number(3)],
    ['borde', numbers(1, 2, 3, 4), number(3)],
    ['borde', numbers(7, 7, 7, 7), number(1)],
    ['borde', numbers(1, 2, 3, 4, 5), number(1)],
    ['borde', numbers(0, 4_000_000_000, 0), number(2)],
    ['borde', numbers(2, 2, 2, 5, 6), number(1)],
    ['borde', numbers(5, 6, 2, 2, 2), number(1)],
    ['tipico', numbers(1, 2, 1, 1, 3, 3, 3), number(2)],
    ['tipico', numbers(1, 2, 1, 3, 1, 1), number(2)],
    ['tipico', numbers(3, 1, 2, 3, 3, 3), number(2)],
    ['tipico', numbers(1, 2, 3, 2, 1, 2, 3), number(2)],
    ['tipico', numbers(1, 1, 2, 3, 1, 1, 1, 1), number(2)],
    ['tipico', numbers(8, 9, 8, 9, 7, 8, 9, 9, 9), number(2)],
    ['tipico', numbers(1, 2, 3, 1, 2, 3, 4, 1, 2), number(3)],
    ['tipico', numbers(1, 3, 2, 3, 2, 3, 4, 4, 4), number(2)],
    ['tipico', numbers(6, 1, 6, 2, 6, 3, 6, 4), number(2)],
    ['tipico', numbers(2, 1, 1, 1, 3, 1, 1, 2, 2), number(2)],
    ['tipico', numbers(5, 4, 3, 2, 1, 2, 3, 4, 5), number(3)],
    [
      'peor',
      numbersBy({
        count: 200_000,
        valueAt: (i) => i,
        rust: 'i',
        go: 'i',
        say: '200 000, de la página 0 a la 199 999',
      }),
      number(HALF),
    ],
    [
      'peor',
      numbersBy({
        count: 200_000,
        valueAt: (i) => i * 13_000,
        rust: 'i * 13000',
        go: 'i * 13000',
        say: '200 000, de 13 000 en 13 000 desde la página 0',
      }),
      number(HALF + 1),
    ],
    [
      'peor',
      numbersBy({
        count: 200_000,
        valueAt: (i) => Math.floor(i / 2),
        rust: 'i / 2',
        go: 'i / 2',
        say: '200 000: cada página dos veces seguidas, de la 0 a la 99 999',
      }),
      number(50_000),
    ],
    ['peor', numbersOf([[4_000_000_000], 200_000]), number(200_000)],
  ],
});
