import { challenge } from './challenge.ts';
import { aNumber, number, numbers, numbersBy, type Input } from './inputs.ts';

const MANY = 300_000;
const PLACES = 100_000;

const many = (
  valueAt: (i: number) => number,
  rust: string,
  go: string,
  say: string,
): Input<readonly number[]> => numbersBy({ count: MANY, valueAt, rust, go, say });

// TLB: how many misses there are when the oldest note leaves first and a 0 erases everything.
export default challenge<[readonly number[], number], number>({
  number: 435,
  rust: 'fallos',
  go: 'fallos',
  wants: aNumber,
  oracle: (pages, places) => {
    let notes: number[] = [];
    let misses = 0;
    for (const page of pages) {
      if (page === 0) notes = [];
      else if (!notes.includes(page)) {
        misses += 1;
        notes = [...notes, page];
        if (notes.length > places) notes = notes.slice(1);
      }
    }
    return misses;
  },
  quick: (pages, places) => {
    // No queue: a page is still there while fewer than `places` misses came after its own.
    const writtenAt = new Map<number, number>();
    let misses = 0;
    let sinceErased = 0;
    for (const page of pages) {
      if (page === 0) {
        writtenAt.clear();
        sinceErased = 0;
        continue;
      }
      const at = writtenAt.get(page);
      if (at !== undefined && at >= sinceErased - places) continue;
      writtenAt.set(page, sinceErased);
      sinceErased += 1;
      misses += 1;
    }
    return misses;
  },
  random: (random) => [Array.from({ length: random(0, 14) }, () => random(0, 5)), random(0, 4)],
  say: (pages, places) =>
    `${pages === 'ninguno' ? 'No se pide nada' : `Pedidos: ${pages}`}. Lugares del cuaderno: ${places}`,
  cases: [
    ['ejemplo', numbers(1, 2, 1, 3), number(2)],
    ['ejemplo', numbers(1, 2, 3, 1), number(2)],
    ['ejemplo', numbers(4, 0, 4), number(3)],
    ['mejor', numbers(), number(5)],
    ['borde', numbers(9), number(1)],
    ['borde', numbers(0), number(1)],
    ['borde', numbers(0, 0, 0), number(2)],
    ['borde', numbers(7, 7, 7), number(0)],
    ['borde', numbers(1, 0, 1), number(0)],
    ['borde', numbers(0, 6, 6, 0), number(4)],
    ['borde', numbers(5, 5, 5, 5), number(1)],
    ['borde', numbers(1, 2, 1, 2, 1), number(1)],
    ['borde', numbers(1, 2, 1, 3, 1), number(2)],
    ['tipico', numbers(1, 2, 3, 1, 4, 1, 2), number(3)],
    ['tipico', numbers(1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5), number(3)],
    ['tipico', numbers(1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5), number(4)],
    ['borde', numbers(1, 2, 0, 1, 2, 1, 2), number(2)],
    ['borde', numbers(5, 0, 6, 5, 5), number(2)],
    ['borde', numbers(1, 2, 3, 0, 3, 2, 1), number(3)],
    ['tipico', numbers(1, 2, 0, 3, 4, 5, 3, 0, 5), number(2)],
    ['tipico', numbers(8, 6, 8, 6, 2, 8, 6, 2), number(2)],
    ['tipico', numbers(3, 1, 3, 2, 3, 1, 3, 4), number(3)],
    ['tipico', numbers(10, 20, 30, 10, 20, 30), number(100_000)],
    ['tipico', numbers(2, 2, 4, 4, 6, 6, 2, 4, 6), number(2)],
    ['borde', numbers(4_000_000_000, 1, 4_000_000_000, 3_999_999_999), number(2)],
    ['tipico', numbers(1, 1, 2, 1, 3, 1, 4, 1, 5, 1), number(3)],
    ['tipico', numbers(7, 8, 9, 0, 9, 8, 7, 9, 8), number(2)],
    [
      'peor',
      many((i) => i + 1, 'i + 1', 'i + 1', '300 000 páginas distintas: 1, 2, 3 y así'),
      number(PLACES),
    ],
    [
      'peor',
      many(
        (i) => (i % PLACES) + 1,
        'i % 100000 + 1',
        'i%100000 + 1',
        '300 000 pedidos: del 1 al 100 000, tres veces',
      ),
      number(PLACES),
    ],
    [
      'peor',
      many(
        (i) => (i % (PLACES + 1)) + 1,
        'i % 100001 + 1',
        'i%100001 + 1',
        '300 000 pedidos: del 1 al 100 001, y de nuevo desde el 1, hasta completar',
      ),
      number(PLACES),
    ],
    [
      'peor',
      many(
        (i) => (i % 150_001 === 150_000 ? 0 : (i % 150_001) + 1),
        'if i % 150001 == 150000 { 0 } else { i % 150001 + 1 }',
        '(i%150001 + 1) * (1 - i%150001/150000)',
        '300 000 pedidos: del 1 al 150 000, un 0, y del 1 en adelante otra vez',
      ),
      number(PLACES),
    ],
    [
      'peor',
      many(
        (i) => 4_000_000_000 - i,
        '4000000000 - i',
        '4000000000 - i',
        '300 000 páginas distintas, desde la 4 000 000 000 hacia abajo',
      ),
      number(PLACES),
    ],
    [
      'peor',
      many(
        (i) => (i % 10 === 9 ? 0 : (i % 7) + 1),
        'if i % 10 == 9 { 0 } else { i % 7 + 1 }',
        '(i%7 + 1) * (1 - i%10/9)',
        '300 000 pedidos: páginas del 1 al 7 en ronda, pero cada décimo pedido es un 0',
      ),
      number(PLACES),
    ],
  ],
});
