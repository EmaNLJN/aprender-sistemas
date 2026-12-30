import { challenge } from './challenge.ts';
import { aNumber, number, numbers, numbersBy, type Input } from './inputs.ts';

const PAGE = 4096;
const PAGES = 4_000_000;
const WHOLE_MAP = PAGES * PAGE;

const map = (
  valueAt: (i: number) => number,
  rust: string,
  go: string,
  say: string,
): Input<readonly number[]> => numbersBy({ count: PAGES, valueAt, rust, go, say });

const inOrder = map(
  (i) => i + 1,
  'i + 1',
  'i + 1',
  '4 000 000 de páginas: en los marcos 1, 2, 3 y así',
);

// Virtual memory: how many trips it takes to read a stretch, when neighbour frames go together.
export default challenge<[readonly number[], number, number], number>({
  number: 433,
  rust: 'viajes',
  go: 'viajes',
  wants: aNumber,
  oracle: (frames, from, count) => {
    // Reads place by place and writes down the frame of each new page.
    const read: number[] = [];
    let page = -1;
    for (let place = from; place < from + count; place += 1) {
      const now = Math.floor(place / PAGE);
      if (now !== page) read.push(frames[now]);
      page = now;
    }
    if (read.includes(0)) return 0;
    return read.filter((frame, index) => index === 0 || frame !== read[index - 1] + 1).length;
  },
  quick: (frames, from, count) => {
    // Starts with one trip for each page touched and takes away the ones that are shared.
    if (count === 0) return 0;
    const touched = frames.slice(Math.floor(from / PAGE), Math.ceil((from + count) / PAGE));
    if (touched.some((frame) => frame === 0)) return 0;
    const shared = touched.slice(1).filter((frame, index) => frame - touched[index] === 1);
    return touched.length - shared.length;
  },
  random: (random) => {
    const frames = Array.from({ length: random(0, 5) }, () => random(0, 6));
    const end = frames.length * PAGE;
    const near = () => Math.max(0, Math.min(end, random(0, frames.length) * PAGE + random(-2, 2)));
    const [one, other] = [near(), near()];
    return [frames, Math.min(one, other), Math.abs(one - other)];
  },
  say: (frames, from, count) =>
    `${frames === 'ninguno' ? 'El mapa no tiene páginas' : `Marcos de las páginas: ${frames}`}. Cantidad de lugares a leer: ${count}, desde el lugar ${from}`,
  cases: [
    ['ejemplo', numbers(7, 8, 3), number(0), number(12_288)],
    ['ejemplo', numbers(4, 9), number(100), number(200)],
    ['ejemplo', numbers(2, 0, 5), number(4096), number(10)],
    ['mejor', numbers(6), number(0), number(1)],
    ['borde', numbers(), number(0), number(0)],
    ['borde', numbers(5, 6), number(100), number(0)],
    ['borde', numbers(5, 6), number(8192), number(0)],
    ['borde', numbers(5), number(0), number(4096)],
    ['borde', numbers(5, 0), number(0), number(4096)],
    ['borde', numbers(5, 0), number(0), number(4097)],
    ['borde', numbers(5, 9), number(4095), number(1)],
    ['borde', numbers(5, 9), number(4095), number(2)],
    ['borde', numbers(5, 9), number(4096), number(1)],
    ['borde', numbers(0, 9), number(4096), number(4096)],
    ['borde', numbers(3, 0, 4), number(0), number(100)],
    ['borde', numbers(6, 5), number(0), number(8192)],
    ['borde', numbers(5, 5), number(0), number(8192)],
    ['tipico', numbers(1, 2, 3, 4), number(0), number(16_384)],
    ['tipico', numbers(1, 2, 4, 5, 9), number(0), number(20_480)],
    ['tipico', numbers(10, 11, 12), number(5000), number(5000)],
    ['tipico', numbers(10, 20, 21), number(4000), number(4200)],
    ['borde', numbers(1, 0, 3), number(0), number(12_288)],
    ['tipico', numbers(0, 2), number(10), number(5000)],
    ['borde', numbers(8, 0), number(4000), number(96)],
    ['borde', numbers(8, 0), number(4000), number(97)],
    ['tipico', numbers(30, 31, 7, 8, 9, 2), number(6000), number(15_000)],
    ['tipico', numbers(2, 4, 6, 8), number(1), number(16_382)],
    ['borde', numbers(999_999_999, 1_000_000_000), number(0), number(8192)],
    ['peor', inOrder, number(0), number(WHOLE_MAP)],
    [
      'peor',
      map(
        (i) => PAGES - i,
        '4000000 - i',
        '4000000 - i',
        '4 000 000 de páginas: en los marcos 4 000 000, 3 999 999, 3 999 998 y así hasta el 1',
      ),
      number(0),
      number(WHOLE_MAP),
    ],
    [
      'peor',
      map(
        (i) => i + Math.floor(i / 100) + 1,
        'i + i / 100 + 1',
        'i + i/100 + 1',
        '4 000 000 de páginas: en marcos seguidos desde el 1, salteando uno cada 100 páginas',
      ),
      number(0),
      number(WHOLE_MAP),
    ],
    [
      'peor',
      map(
        (i) => (i === PAGES - 1 ? 0 : i + 1),
        'if i == 3999999 { 0 } else { i + 1 }',
        '(i + 1) * (1 - i/3999999)',
        '4 000 000 de páginas: en los marcos 1, 2, 3 y así, pero la última no está',
      ),
      number(0),
      number(WHOLE_MAP),
    ],
    [
      'peor',
      map(
        (i) => i * 2 + 1,
        'i * 2 + 1',
        'i*2 + 1',
        '4 000 000 de páginas: en los marcos 1, 3, 5 y así',
      ),
      number(4095),
      number(WHOLE_MAP - 8190),
    ],
    [
      'peor',
      map(
        (i) => i,
        'i',
        'i',
        '4 000 000 de páginas: la primera no está, y las demás, en los marcos 1, 2, 3 y así',
      ),
      number(PAGE),
      number(WHOLE_MAP - PAGE),
    ],
  ],
});
