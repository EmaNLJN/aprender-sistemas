import { challenge } from './challenge.ts';
import { aNumber, number, numbers, numbersBy } from './inputs.ts';

const REQUESTS = 300_000;
const LIMIT = 100_000;

const cycle = (length: number) =>
  numbersBy({
    count: REQUESTS,
    valueAt: (i) => i % length,
    rust: `i % ${length}`,
    go: `i % ${length}`,
    say: `300 000: de la página 0 a la ${length === LIMIT ? '99 999' : '100 000'}, una vuelta tras otra`,
  });

// The whole MMU: how long all the requests take with a notebook of shortcuts, memory and disk.
export default challenge<[readonly number[], number, number], number>({
  number: 441,
  rust: 'cuanto_tarda',
  go: 'cuantoTarda',
  wants: aNumber,
  oracle: (pages, shortcuts, frames) => {
    const memory: number[] = [];
    let notebook: number[] = [];
    let time = 0;
    for (const page of pages) {
      if (notebook.includes(page)) {
        time += 1;
        continue;
      }
      if (memory.includes(page)) time += 5;
      else {
        time += 1005;
        if (memory.length === frames) {
          const gone = memory.shift();
          notebook = notebook.filter((other) => other !== gone);
        }
        memory.push(page);
      }
      if (shortcuts === 0) continue;
      if (notebook.length === shortcuts) notebook.shift();
      notebook.push(page);
    }
    return time;
  },
  quick: (pages, shortcuts, frames) => {
    // Memory without lists: a page stays while fewer than `frames` pages were loaded after it.
    // A set of JavaScript remembers the order of arrival, also after removing from the middle.
    const loadOf = new Map<number, number>();
    const loaded: number[] = [];
    const notebook = new Set<number>();
    let time = 0;
    for (const page of pages) {
      if (notebook.has(page)) {
        time += 1;
        continue;
      }
      const load = loadOf.get(page);
      if (load !== undefined && loaded.length - load <= frames) time += 5;
      else {
        time += 1005;
        if (loaded.length >= frames) notebook.delete(loaded[loaded.length - frames]);
        loaded.push(page);
        loadOf.set(page, loaded.length - 1);
      }
      if (shortcuts === 0) continue;
      if (notebook.size === shortcuts) notebook.delete(notebook.values().next().value as number);
      notebook.add(page);
    }
    return time;
  },
  random: (random) => [
    Array.from({ length: random(0, 20) }, () => random(0, random(1, 6))),
    random(0, 4),
    random(1, 4),
  ],
  say: (pages, shortcuts, frames) =>
    `${pages === 'ninguno' ? 'No hay ningún pedido' : `Pedidos: ${pages}`}. Los atajos son ${shortcuts} y los marcos, ${frames}`,
  cases: [
    ['ejemplo', numbers(7, 7, 7), number(1), number(1)],
    ['ejemplo', numbers(1, 2, 1), number(1), number(2)],
    ['ejemplo', numbers(3, 8, 3, 8), number(2), number(2)],
    ['borde', numbers(), number(2), number(2)],
    ['mejor', numbers(5), number(1), number(1)],
    ['borde', numbers(4, 4), number(0), number(1)],
    ['borde', numbers(1, 2, 1, 2), number(0), number(2)],
    ['borde', numbers(1, 2, 1, 2), number(5), number(1)],
    ['borde', numbers(1, 2, 3, 1, 2, 3), number(10), number(10)],
    ['borde', numbers(0, 4_000_000_000, 0), number(1), number(2)],
    ['tipico', numbers(5, 3, 5), number(2), number(1)],
    ['tipico', numbers(1, 3, 1, 2, 1), number(2), number(4)],
    ['tipico', numbers(3, 5, 3, 4, 5), number(1), number(2)],
    ['tipico', numbers(3, 1, 5, 3, 4, 5), number(2), number(3)],
    ['tipico', numbers(5, 2, 3, 5, 4, 5, 1, 4), number(2), number(3)],
    ['tipico', numbers(1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5), number(2), number(3)],
    ['tipico', numbers(1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5), number(3), number(4)],
    ['tipico', numbers(1, 2, 1, 3, 1, 4, 1, 5, 1), number(2), number(3)],
    ['tipico', numbers(1, 2, 3, 2, 1, 2, 3), number(3), number(2)],
    ['borde', numbers(1, 2, 3, 1, 2, 3, 1), number(3), number(2)],
    ['tipico', numbers(6, 7, 6, 8, 6, 9, 6, 7), number(1), number(3)],
    ['tipico', numbers(1, 2, 3, 1, 4, 2, 1, 5, 3, 1), number(2), number(2)],
    ['tipico', numbers(8, 1, 2, 8, 3, 8, 1, 2, 3, 8), number(2), number(4)],
    ['borde', numbers(1, 1, 2, 2, 1, 1), number(1), number(1)],
    ['tipico', numbers(4, 5, 6, 4, 7, 5, 4, 6, 8, 4, 7), number(3), number(4)],
    ['tipico', numbers(2, 4, 2, 6, 4, 8, 2, 6, 4, 2), number(4), number(3)],
    ['peor', cycle(LIMIT), number(LIMIT), number(LIMIT)],
    ['peor', cycle(LIMIT + 1), number(LIMIT), number(LIMIT)],
    [
      'peor',
      numbersBy({
        count: REQUESTS,
        valueAt: (i) => {
          if (i < LIMIT) return i;
          const pair = Math.floor((i - LIMIT) / 2);
          return i % 2 === 0 ? pair : LIMIT + pair;
        },
        rust: 'if i < 100000 { i } else if i % 2 == 0 { (i - 100000) / 2 } else { 100000 + (i - 100000) / 2 }',
        go: 'func() int { if i < 100000 { return i }; return (i-100000)/2 + i%2*100000 }()',
        say: '300 000: de la página 0 a la 99 999; después, de a dos: 0 y 100 000, 1 y 100 001, y así hasta 99 999 y 199 999',
      }),
      number(LIMIT - 1),
      number(LIMIT),
    ],
    ['peor', cycle(LIMIT), number(0), number(LIMIT)],
    [
      'peor',
      numbersBy({
        count: REQUESTS,
        valueAt: (i) => i * 13_000,
        rust: 'i * 13000',
        go: 'i * 13000',
        say: '300 000, de 13 000 en 13 000 desde la página 0',
      }),
      number(LIMIT),
      number(LIMIT),
    ],
  ],
});
