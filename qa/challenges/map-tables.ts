import { challenge } from './challenge.ts';
import { aNumber, numbers, numbersBy, type Input } from './inputs.ts';

const ROWS = 512;
const LAST_PAGE = 68_719_476_735;
const MANY = 300_000;
// How many pages share the table of each floor below the top one.
const SPANS = [ROWS ** 3, ROWS ** 2, ROWS];
const [TOP_SPAN, MIDDLE_SPAN, BOTTOM_SPAN] = SPANS;

type Table = Map<number, Table>;

const many = (
  valueAt: (i: number) => number,
  rust: string,
  go: string,
  say: string,
): Input<readonly number[]> => numbersBy({ count: MANY, valueAt, rust, go, say });

// Page tables: how many tables a four-floor map needs for the pages it holds.
export default challenge<[readonly number[]], number>({
  number: 434,
  rust: 'cuantas_tablas',
  go: 'cuantasTablas',
  wants: aNumber,
  oracle: (pages) => {
    // Builds the map: a table is created the first time that a page goes through its row.
    const top: Table = new Map();
    let tables = 1;
    for (const page of pages) {
      let table = top;
      for (const span of SPANS) {
        const row = Math.floor(page / span) % ROWS;
        let next = table.get(row);
        if (next === undefined) {
          next = new Map();
          table.set(row, next);
          tables += 1;
        }
        table = next;
      }
    }
    return tables;
  },
  quick: (pages) => {
    // With the pages in order, those that share a table are next to each other.
    const inOrder = [...pages].sort((one, other) => one - other);
    const opens = (span: number) =>
      inOrder.filter(
        (page, index) =>
          index === 0 || Math.floor(page / span) !== Math.floor(inOrder[index - 1] / span),
      ).length;
    return SPANS.reduce((tables, span) => tables + opens(span), 1);
  },
  random: (random) => [
    Array.from(
      { length: random(0, 8) },
      () =>
        random(0, 2) * TOP_SPAN +
        random(0, 2) * MIDDLE_SPAN +
        random(0, 2) * BOTTOM_SPAN +
        random(0, 2),
    ),
  ],
  say: (pages) =>
    pages === 'ninguno' ? 'No se anota ninguna página' : `Páginas anotadas: ${pages}`,
  cases: [
    ['ejemplo', numbers(7)],
    ['ejemplo', numbers(0, 1, 600)],
    ['ejemplo', numbers(3, 300_000)],
    ['mejor', numbers()],
    ['borde', numbers(0)],
    ['borde', numbers(LAST_PAGE)],
    ['borde', numbers(5, 5, 5)],
    ['borde', numbers(0, 511)],
    ['borde', numbers(511, 512)],
    ['borde', numbers(262_143, 262_144)],
    ['borde', numbers(134_217_727, 134_217_728)],
    ['borde', numbers(0, LAST_PAGE)],
    ['borde', numbers(0, TOP_SPAN)],
    ['borde', numbers(MIDDLE_SPAN, TOP_SPAN + MIDDLE_SPAN)],
    ['borde', numbers(3 * BOTTOM_SPAN, MIDDLE_SPAN + 3 * BOTTOM_SPAN)],
    ['borde', numbers(9, TOP_SPAN + 9, 2 * TOP_SPAN + 9)],
    ['tipico', numbers(1000, 2000, 3000)],
    ['tipico', numbers(2000, 10, 2001, 11, 2000)],
    ['tipico', numbers(0, 512, 1024, 1536, 2048)],
    ['tipico', numbers(0, 262_144, 524_288)],
    ['tipico', numbers(1, 513, 262_145, 262_657)],
    ['tipico', numbers(134_217_728, 134_217_729, 134_218_240)],
    ['tipico', numbers(5_000_000_000, 4, 5_000_000_001, 4)],
    ['borde', numbers(LAST_PAGE, LAST_PAGE - 511, LAST_PAGE - 512)],
    ['tipico', numbers(0, 1, 512, 262_144, 134_217_728)],
    ['tipico', numbers(68_000_000_000, 34_000_000_000, 17_000_000_000, 0)],
    ['tipico', numbers(MIDDLE_SPAN * 512, MIDDLE_SPAN * 511, MIDDLE_SPAN * 513)],
    [
      'peor',
      many((i) => i * ROWS, 'i * 512', 'i * 512', '300 000 páginas, de 512 en 512 desde la 0'),
    ],
    [
      'peor',
      many(
        (i) => ((i * 7919) % MANY) * ROWS,
        '(i * 7919 % 300000) * 512',
        '(i * 7919 % 300000) * 512',
        '300 000 páginas, las de 512 en 512 desde la 0, en orden mezclado',
      ),
    ],
    [
      'peor',
      many(
        (i) => i * 228_000,
        'i * 228000',
        'i * 228000',
        '300 000 páginas, de 228 000 en 228 000 desde la 0',
      ),
    ],
    [
      'peor',
      many(
        (i) => LAST_PAGE - i * 1000,
        '68719476735 - i * 1000',
        '68719476735 - i*1000',
        '300 000 páginas, de 1000 en 1000 hacia atrás desde la última, la 68 719 476 735',
      ),
    ],
    [
      'peor',
      many(
        () => LAST_PAGE,
        '68719476735 + i * 0',
        '68719476735 + i*0',
        '300 000 veces la última página, la 68 719 476 735',
      ),
    ],
  ],
});
