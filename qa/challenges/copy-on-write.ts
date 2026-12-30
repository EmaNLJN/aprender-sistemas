import { challenge } from './challenge.ts';
import { aNumber, number, pairs, pairsBy, pairsOf, type Pair } from './inputs.ts';

// Paging: how many copies the kernel makes when programs that share their pages write on them.
export default challenge<[number, readonly Pair[]], number>({
  number: 436,
  rust: 'cuantas_copias',
  go: 'cuantasCopias',
  wants: aNumber,
  oracle: (programs, writes) => {
    // Which physical page each program uses for each page. Zero is the original one.
    const uses = Array.from({ length: programs }, () => new Map<number, number>());
    let copies = 0;
    for (const [writer, page] of writes) {
      const mine = uses[writer].get(page) ?? 0;
      const shared = uses.some(
        (other, program) => program !== writer && (other.get(page) ?? 0) === mine,
      );
      if (shared) uses[writer].set(page, (copies += 1));
    }
    return copies;
  },
  quick: (programs, writes) => {
    // Only who wrote where matters: with the writes sorted by page, each page counts its writers.
    const sorted = [...writes].sort((one, other) => one[1] - other[1] || one[0] - other[0]);
    let [copies, writers] = [0, 0];
    sorted.forEach(([writer, page], index) => {
      const before = sorted[index - 1];
      if (before === undefined || before[1] !== page) writers = 0;
      else if (before[0] === writer) return;
      writers += 1;
      if (writers < programs) copies += 1;
    });
    return copies;
  },
  random: (random) => {
    const programs = random(1, 4);
    const writes = Array.from({ length: random(0, 14) }, (): Pair => [
      random(0, programs - 1),
      random(0, 3),
    ]);
    return [programs, writes];
  },
  say: (programs, writes) =>
    `Hay ${programs} ${programs === '1' ? 'programa' : 'programas'}. ${
      writes === 'ninguno' ? 'Nadie escribe' : `Las escrituras (programa-página) son ${writes}`
    }`,
  cases: [
    ['ejemplo', number(2), pairs([0, 7], [0, 8])],
    ['ejemplo', number(3), pairs([1, 4], [2, 4])],
    ['ejemplo', number(4), pairs([3, 1], [0, 2], [1, 1])],
    ['borde', number(5), pairs()],
    ['mejor', number(2), pairs([1, 0])],
    ['borde', number(1), pairs([0, 5])],
    ['borde', number(1), pairs([0, 5], [0, 6], [0, 5])],
    ['borde', number(2), pairs([0, 3], [1, 3])],
    ['borde', number(2), pairs([1, 3], [0, 3])],
    ['borde', number(3), pairs([0, 9], [1, 9], [2, 9])],
    ['borde', number(3), pairs([2, 9], [1, 9], [0, 9])],
    ['borde', number(2), pairs([0, 4], [0, 4])],
    ['tipico', number(3), pairs([1, 4], [1, 4], [1, 4])],
    ['tipico', number(3), pairs([0, 1], [0, 2], [0, 3])],
    ['tipico', number(2), pairs([0, 1], [1, 2])],
    ['tipico', number(2), pairs([0, 1], [1, 1], [0, 2], [1, 2])],
    ['borde', number(2), pairs([0, 6], [1, 6], [1, 6], [0, 6])],
    ['tipico', number(3), pairs([0, 2], [1, 2], [0, 2], [2, 2], [1, 2])],
    ['tipico', number(3), pairs([2, 8], [2, 3], [0, 8], [1, 8], [1, 3])],
    ['tipico', number(4), pairs([1, 0], [2, 0], [3, 0], [1, 0], [0, 0])],
    ['tipico', number(4), pairs([0, 5], [1, 5], [0, 5], [1, 5], [0, 5])],
    ['borde', number(3), pairs([0, 0], [1, 1000], [1, 0], [0, 1000])],
    ['borde', number(2), pairs([0, 1_000], [1, 0])],
    ['borde', number(2), pairs([0, 4_000_000_000], [1, 4_000_000_000], [0, 0])],
    ['borde', number(1_000), pairs([999, 4_000_000_000], [0, 4_000_000_000], [999, 0])],
    ['tipico', number(5), pairs([4, 2], [3, 2], [4, 2], [2, 7], [3, 2], [0, 7])],
    ['tipico', number(2), pairs([1, 1], [1, 2], [1, 3], [0, 3], [0, 2], [0, 1])],
    [
      'peor',
      number(1_000),
      pairsBy({
        count: 300_000,
        valueAt: (i) => [i % 1_000, Math.floor(i / 1_000)],
        rust: '((i % 1000) as usize, (i / 1000) as u32)',
        go: '[2]int{i % 1000, i / 1000}',
        say: '300 000: los 1 000 programas escriben en la página 0, después todos en la 1, y así hasta la 299',
      }),
    ],
    [
      'peor',
      number(2),
      pairsBy({
        count: 300_000,
        valueAt: (i) => [i % 2, Math.floor(i / 2) * 26_000],
        rust: '((i % 2) as usize, (i / 2) as u32 * 26000)',
        go: '[2]int{i % 2, i / 2 * 26000}',
        say: '300 000: el programa 0 y el 1 escriben en la página 0, después en la 26 000, después en la 52 000, y así, de a 26 000',
      }),
    ],
    [
      'peor',
      number(1_000),
      pairsBy({
        count: 300_000,
        valueAt: (i) => [i % 1_000, 4_000_000_000 - i],
        rust: '((i % 1000) as usize, 4000000000u32 - i as u32)',
        go: '[2]int{i % 1000, 4000000000 - i}',
        say: '300 000, cada una en una página distinta, de la 4 000 000 000 para abajo; escriben por turno los programas del 0 al 999',
      }),
    ],
    ['peor', number(1_000), pairsOf([7, 7], 300_000)],
    [
      'peor',
      number(1_000),
      pairsBy({
        count: 300_000,
        valueAt: (i) => [i % 1_000, 5],
        rust: '((i % 1000) as usize, 5u32)',
        go: '[2]int{i % 1000, 5}',
        say: '300 000, todas en la página 5: los programas del 0 al 999, por turno, una y otra vez',
      }),
    ],
  ],
});
