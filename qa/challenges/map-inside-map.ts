import { challenge } from './challenge.ts';
import { aNumber, number, numbers, numbersBy, whole } from './inputs.ts';

const PAGES = 200_000;
const QUINTILLION = 10n ** 18n;

// Virtual machines: where a page ends after going through the same map once per machine.
export default challenge<[readonly number[], number, bigint], number>({
  number: 440,
  rust: 'donde_termina',
  go: 'dondeTermina',
  wants: aNumber,
  oracle: (map, page, machines) => {
    let at = page;
    if (machines <= 1_000n) {
      for (let machine = 0n; machine < machines; machine += 1n) at = map[at];
      return at;
    }
    // Too many to go one by one: two machines together are one machine with another map.
    let together = map;
    for (let left = machines; left > 0n; left /= 2n) {
      if (left % 2n === 1n) at = together[at];
      const single = together;
      together = single.map((next) => single[next]);
    }
    return at;
  },
  quick: (map, page, machines) => {
    // The way repeats sooner or later: from there on, only the remainder of the loop matters.
    const path: number[] = [];
    const seenAt = new Map<number, number>();
    for (let at = page; ; at = map[at]) {
      if (BigInt(path.length) === machines) return at;
      const entry = seenAt.get(at);
      if (entry !== undefined) {
        const loop = BigInt(path.length - entry);
        return path[entry + Number((machines - BigInt(entry)) % loop)];
      }
      seenAt.set(at, path.length);
      path.push(at);
    }
  },
  random: (random) => {
    const size = random(1, 7);
    const map = Array.from({ length: size }, () => random(0, size - 1));
    const machines = random(0, 1) === 0 ? random(0, 20) : random(1_001, 2_000_000_000);
    return [map, random(0, size - 1), BigInt(machines)];
  },
  say: (map, page, machines) =>
    `Mapa, desde la página 0: ${map}. Salís de la página ${page} y las máquinas son ${machines}`,
  cases: [
    ['ejemplo', numbers(1, 2, 0), number(0), whole(2n)],
    ['ejemplo', numbers(3, 3, 3, 3), number(1), whole(1n)],
    ['ejemplo', numbers(1, 0, 2), number(0), whole(5n)],
    ['borde', numbers(1, 2, 0), number(1), whole(0n)],
    ['borde', numbers(0), number(0), whole(0n)],
    ['mejor', numbers(0), number(0), whole(1n)],
    ['borde', numbers(0), number(0), whole(QUINTILLION)],
    ['borde', numbers(1, 1), number(0), whole(QUINTILLION)],
    ['borde', numbers(0, 1, 2), number(2), whole(7n)],
    ['borde', numbers(1, 2, 3, 0), number(0), whole(4n)],
    ['borde', numbers(1, 2, 3, 0), number(2), whole(12n)],
    ['borde', numbers(1, 2, 3, 0), number(2), whole(13n)],
    ['tipico', numbers(1, 2, 3, 4, 2), number(0), whole(2n)],
    ['tipico', numbers(1, 2, 3, 4, 2), number(0), whole(4n)],
    ['tipico', numbers(1, 2, 3, 4, 2), number(0), whole(5n)],
    ['tipico', numbers(1, 2, 3, 4, 2), number(0), whole(8n)],
    ['tipico', numbers(1, 2, 3, 4, 2), number(0), whole(1_000_000n)],
    ['tipico', numbers(1, 2, 3, 4, 5, 3), number(0), whole(100n)],
    ['tipico', numbers(2, 0, 3, 4, 2), number(1), whole(10n)],
    ['tipico', numbers(4, 0, 1, 2, 3), number(4), whole(1_000_000_007n)],
    ['tipico', numbers(1, 2, 0, 4, 5, 3), number(3), whole(100n)],
    ['tipico', numbers(5, 4, 1, 1, 2, 3), number(0), whole(9n)],
    ['borde', numbers(1, 2, 3, 3), number(0), whole(2n)],
    ['borde', numbers(1, 2, 3, 3), number(0), whole(QUINTILLION)],
    ['borde', numbers(1, 2, 3, 4, 5, 6, 3), number(0), whole(4_294_967_298n)],
    ['tipico', numbers(1, 2, 0), number(2), whole(QUINTILLION)],
    ['tipico', numbers(3, 2, 1, 4, 5, 6, 3), number(0), whole(999_999_999_999_999_999n)],
    [
      'peor',
      numbersBy({
        count: PAGES,
        valueAt: (i) => (i + 1) % PAGES,
        rust: '(i + 1) % 200000',
        go: '(i + 1) % 200000',
        say: '200 000 páginas: cada una va a la siguiente, y la 199 999 a la 0',
      }),
      number(0),
      whole(QUINTILLION - 1n),
    ],
    [
      'peor',
      numbersBy({
        count: PAGES,
        valueAt: (i) => Math.min(i + 1, PAGES - 1),
        rust: '(i + 1).min(199999)',
        go: 'min(i+1, 199999)',
        say: '200 000 páginas: cada una va a la siguiente, y la 199 999 a sí misma',
      }),
      number(0),
      whole(QUINTILLION),
    ],
    [
      'peor',
      numbersBy({
        count: PAGES,
        valueAt: (i) => (i === PAGES - 1 ? 100_000 : i + 1),
        rust: 'if i == 199999 { 100000 } else { i + 1 }',
        go: 'i + 1 - (i/199999)*100000',
        say: '200 000 páginas: cada una va a la siguiente, y la 199 999 a la 100 000',
      }),
      number(0),
      whole(QUINTILLION),
    ],
    [
      'peor',
      numbersBy({
        count: PAGES,
        valueAt: (i) => (i === PAGES - 1 ? PAGES - 2 : i + 1),
        rust: 'if i == 199999 { 199998 } else { i + 1 }',
        go: 'i + 1 - (i/199999)*2',
        say: '200 000 páginas: cada una va a la siguiente, y la 199 999 a la 199 998',
      }),
      number(1),
      whole(QUINTILLION - 1n),
    ],
    [
      'peor',
      numbersBy({
        count: PAGES,
        valueAt: (i) => (i + PAGES - 1) % PAGES,
        rust: '(i + 199999) % 200000',
        go: '(i + 199999) % 200000',
        say: '200 000 páginas: cada una va a la anterior, y la 0 a la 199 999',
      }),
      number(5),
      whole(QUINTILLION),
    ],
  ],
});
