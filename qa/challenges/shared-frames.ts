import { challenge } from './challenge.ts';
import { aNumber, numbers, numbersBy, numbersOf } from './inputs.ts';

const PAGES = 300_000;
const HIGHEST = 4_000_000_000;

export default challenge<[readonly number[], readonly number[]], number>({
  number: 428,
  rust: 'marcos_compartidos',
  go: 'marcosCompartidos',
  wants: aNumber,
  oracle: (one, other) => {
    const frames = one.filter((frame, page) => frame !== 0 && one.indexOf(frame) === page);
    return frames.filter((frame) => other.includes(frame)).length;
  },
  quick: (one, other) => {
    // Both maps sorted and walked side by side.
    const sorted = (map: readonly number[]) =>
      [...new Set(map)].filter((frame) => frame !== 0).sort((a, b) => a - b);
    const [left, right] = [sorted(one), sorted(other)];
    let [at, against, shared] = [0, 0, 0];
    while (at < left.length && against < right.length) {
      if (left[at] < right[against]) at += 1;
      else if (left[at] > right[against]) against += 1;
      else [at, against, shared] = [at + 1, against + 1, shared + 1];
    }
    return shared;
  },
  random: (random) => {
    const map = () =>
      Array.from({ length: random(0, 8) }, () =>
        random(0, 6) === 0 ? HIGHEST - random(0, 1) : random(0, 5),
      );
    return [map(), map()];
  },
  say: (one, other) => {
    const map = (said: string) => (said === 'ninguno' ? 'no tiene páginas' : said);
    return `El mapa de un programa: ${map(one)}. El del otro: ${map(other)}`;
  },
  cases: [
    ['ejemplo', numbers(3, 0, 7), numbers(7, 4)],
    ['ejemplo', numbers(1, 2), numbers(3, 4)],
    ['ejemplo', numbers(5, 6, 8), numbers(8, 9, 5)],
    ['mejor', numbers(), numbers()],
    ['borde', numbers(), numbers(1, 2)],
    ['borde', numbers(1, 2), numbers()],
    ['borde', numbers(0, 0), numbers(0, 0, 0)],
    ['borde', numbers(0, 5), numbers(5, 0)],
    ['borde', numbers(4, 4, 4), numbers(4)],
    ['borde', numbers(4), numbers(4, 4, 4)],
    ['borde', numbers(4, 4), numbers(4, 4)],
    ['borde', numbers(1, 2), numbers(2, 1)],
    ['borde', numbers(9), numbers(9)],
    ['borde', numbers(9), numbers(8)],
    ['borde', numbers(HIGHEST, 1), numbers(HIGHEST)],
    ['borde', numbers(HIGHEST, HIGHEST - 1), numbers(HIGHEST - 2, HIGHEST - 1)],
    ['tipico', numbers(2, 4, 6, 8), numbers(1, 3, 5, 7)],
    ['tipico', numbers(2, 4, 6, 8), numbers(8, 6, 4, 2)],
    ['tipico', numbers(10), numbers(1, 2, 3, 10)],
    ['tipico', numbers(1, 2, 3, 10), numbers(10)],
    ['tipico', numbers(7, 0, 7, 3, 0), numbers(0, 3, 3, 7, 7)],
    ['tipico', numbers(1, 1, 2, 2, 3, 3), numbers(3, 3, 1, 1)],
    ['tipico', numbers(5, 5, 5, 6), numbers(5, 7, 7, 7)],
    ['tipico', numbers(0, 1, 0, 2), numbers(2, 0, 3, 0)],
    ['tipico', numbers(100, 200, 300), numbers(300, 300, 0, 100, 400, 100)],
    ['tipico', numbers(11, 12, 13, 14, 15), numbers(0, 15, 0, 11)],
    ['tipico', numbers(6, 0, 1, 9, 6, 2), numbers(2, 2, 9, 0, 0, 5, 1)],
    [
      'peor',
      numbersBy({
        count: PAGES,
        valueAt: (i) => i + 1,
        rust: 'i + 1',
        go: 'i + 1',
        say: 'los marcos del 1 al 300 000, en orden',
      }),
      numbersBy({
        count: PAGES,
        valueAt: (i) => PAGES + 1 + i,
        rust: '300001 + i',
        go: '300001 + i',
        say: 'los marcos del 300 001 al 600 000, en orden',
      }),
    ],
    [
      'peor',
      numbersBy({
        count: PAGES,
        valueAt: (i) => i + 1,
        rust: 'i + 1',
        go: 'i + 1',
        say: 'los marcos del 1 al 300 000, en orden',
      }),
      numbersBy({
        count: PAGES,
        valueAt: (i) => PAGES - i,
        rust: '300000 - i',
        go: '300000 - i',
        say: 'los marcos del 300 000 al 1, al revés',
      }),
    ],
    [
      'peor',
      numbersBy({
        count: PAGES,
        valueAt: (i) => HIGHEST - 2 * i,
        rust: '4000000000 - 2 * i',
        go: '4000000000 - 2*i',
        say: '300 000 marcos desde el 4 000 000 000, bajando de a 2',
      }),
      numbersBy({
        count: PAGES,
        valueAt: (i) => HIGHEST - 3 * i,
        rust: '4000000000 - 3 * i',
        go: '4000000000 - 3*i',
        say: '300 000 marcos desde el 4 000 000 000, bajando de a 3',
      }),
    ],
    [
      'peor',
      numbersBy({
        count: PAGES,
        valueAt: (i) => (i % 2) * i,
        rust: 'i % 2 * i',
        go: 'i % 2 * i',
        say: '300 000 páginas, las de lugar par sin marco y las de lugar impar en el marco de su número',
      }),
      numbersBy({
        count: PAGES,
        valueAt: (i) => ((i + 1) % 2) * (i + 1),
        rust: '(i + 1) % 2 * (i + 1)',
        go: '(i + 1) % 2 * (i + 1)',
        say: '300 000 páginas, las de lugar par en el marco de su número más 1 y las otras sin marco',
      }),
    ],
    ['peor', numbersOf([[7], PAGES]), numbersOf([[0, 7], PAGES / 2])],
  ],
});
