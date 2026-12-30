import { challenge } from './challenge.ts';
import { aNumber, flags, flagsBy, numbers, numbersBy } from './inputs.ts';

const COUNT = 1_000_000;

const follows = (valueAt: (index: number) => number, rust: string, go: string, say: string) =>
  numbersBy({ count: COUNT, valueAt, rust, go, say });

const oneChain = follows(
  (i) => Math.max(i - 1, 0),
  'if i == 0 { 0 } else { i - 1 }',
  'max(i-1, 0)',
  '1 000 000 de bloques: cada uno sigue al de número anterior',
);
const allValid = flagsBy({
  count: COUNT,
  valueAt: () => true,
  rust: `i < ${COUNT}`,
  go: 'true',
  say: 'todos',
});
const allButOne = (bad: number, say: string) =>
  flagsBy({
    count: COUNT,
    valueAt: (i) => i !== bad,
    rust: `i != ${bad}`,
    go: `i != ${bad}`,
    say,
  });

// Cryptocurrency trees: the last block of the branch that wins.
export default challenge<[readonly number[], readonly boolean[]], number>({
  number: 415,
  rust: 'punta',
  go: 'punta',
  wants: aNumber,
  oracle: (parents, valid) => {
    let [tip, longest] = [0, 0];
    parents.forEach((_, block) => {
      const branch = [block];
      while (branch[branch.length - 1] !== 0) branch.push(parents[branch[branch.length - 1]]);
      // The blocks come in order, so only a longer branch takes the lead.
      if (branch.every((one) => valid[one]) && branch.length > longest)
        [tip, longest] = [block, branch.length];
    });
    return tip;
  },
  quick: (parents, valid) => {
    // Grows the tree from the root, one level at a time: the last level holds the longest branches.
    const children = parents.map((): number[] => []);
    for (let block = 1; block < parents.length; block += 1) children[parents[block]].push(block);
    let level = [0];
    for (;;) {
      const next = level.flatMap((block) => children[block].filter((child) => valid[child]));
      if (next.length === 0) return level.reduce((first, one) => Math.min(first, one));
      level = next;
    }
  },
  random: (random) => {
    const count = random(1, 9);
    return [
      Array.from({ length: count }, (_, block) => (block === 0 ? 0 : random(0, block - 1))),
      Array.from({ length: count }, (_, block) => block === 0 || random(0, 3) > 0),
    ];
  },
  say: (parents, valid) => `A quién sigue cada uno, desde el 0: ${parents}. Válidos: ${valid}`,
  cases: [
    ['ejemplo', numbers(0, 0, 1, 2), flags(true, true, true, true)],
    ['ejemplo', numbers(0, 0, 0, 2), flags(true, true, true, true)],
    ['ejemplo', numbers(0, 0, 1), flags(true, true, false)],
    ['mejor', numbers(0), flags(true)],
    ['borde', numbers(0, 0), flags(true, false)],
    ['borde', numbers(0, 0), flags(true, true)],
    ['borde', numbers(0, 0, 0), flags(true, true, true)],
    ['borde', numbers(0, 0, 0), flags(true, false, true)],
    ['borde', numbers(0, 0, 0, 0), flags(true, false, false, false)],
    ['borde', numbers(0, 0, 1, 2), flags(true, false, true, true)],
    ['borde', numbers(0, 0, 1, 0), flags(true, false, true, true)],
    ['borde', numbers(0, 0, 1, 2, 3), flags(true, true, false, true, true)],
    ['borde', numbers(0, 0, 0, 2, 1), flags(true, true, true, true, true)],
    ['borde', numbers(0, 0, 0, 1, 2), flags(true, true, true, true, true)],
    ['tipico', numbers(0, 0, 1, 2, 0), flags(true, true, true, true, true)],
    ['tipico', numbers(0, 0, 1, 1, 3), flags(true, true, true, true, true)],
    ['tipico', numbers(0, 0, 0, 2, 3), flags(true, true, true, true, true)],
    ['borde', numbers(0, 0, 1, 0, 3, 4), flags(true, true, true, true, true, true)],
    [
      'tipico',
      numbers(0, 0, 1, 2, 0, 4, 5, 6),
      flags(true, true, true, true, true, true, true, true),
    ],
    [
      'tipico',
      numbers(0, 0, 1, 2, 0, 4, 5, 6),
      flags(true, true, true, true, true, false, true, true),
    ],
    ['borde', numbers(0, 0, 1, 2, 3), flags(true, true, true, true, false)],
    ['tipico', numbers(0, 0, 0, 1, 2, 4, 3), flags(true, true, true, true, true, true, true)],
    ['tipico', numbers(0, 0, 1, 1, 2, 3, 5), flags(true, true, true, false, true, true, true)],
    ['tipico', numbers(0, 0, 0, 0, 3, 2, 4), flags(true, true, true, true, true, true, true)],
    [
      'tipico',
      numbers(0, 0, 1, 2, 3, 4, 2, 6),
      flags(true, true, true, false, true, true, true, true),
    ],
    [
      'tipico',
      numbers(0, 0, 0, 1, 1, 2, 2, 5, 3),
      flags(true, true, true, true, true, true, true, true, true),
    ],
    ['borde', numbers(0, 0, 1, 2, 3, 0), flags(true, false, true, true, true, true)],
    [
      'tipico',
      numbers(0, 0, 1, 0, 3, 4, 1, 6, 7),
      flags(true, true, true, true, true, false, true, true, true),
    ],
    [
      'tipico',
      numbers(0, 0, 1, 2, 2, 4, 1, 6),
      flags(true, true, true, true, true, true, true, false),
    ],
    ['peor', oneChain, allValid],
    [
      'peor',
      numbersBy({
        count: COUNT - 1,
        valueAt: (i) => Math.max(i - 2, 0),
        rust: 'if i < 2 { 0 } else { i - 2 }',
        go: 'max(i-2, 0)',
        say: '999 999 bloques: el 1 y el 2 siguen al 0, y después cada uno sigue al que tiene dos números menos',
      }),
      flagsBy({
        count: COUNT - 1,
        valueAt: () => true,
        rust: `i < ${COUNT}`,
        go: 'true',
        say: 'todos',
      }),
    ],
    ['peor', oneChain, allButOne(600_000, 'todos menos el 600 000')],
    [
      'peor',
      follows(
        (i) => (i === 0 ? 0 : i % 2 === 0 ? i - 2 : i - 1),
        'if i == 0 { 0 } else if i % 2 == 0 { i - 2 } else { i - 1 }',
        'max(i-2+i%2, 0)',
        '1 000 000 de bloques: cada par sigue al par anterior, y cada impar, al par de justo antes',
      ),
      allValid,
    ],
    [
      'peor',
      follows(
        (i) => (i <= 500_000 ? Math.max(i - 1, 0) : i === 500_001 ? 0 : i - 1),
        'if i == 0 || i == 500001 { 0 } else { i - 1 }',
        'max(i-1, 0) * min(1, max(i-500001, 500001-i))',
        '1 000 000 de bloques: cada uno sigue al de número anterior, menos el 500 001, que sigue al 0',
      ),
      allButOne(1, 'todos menos el 1'),
    ],
  ],
});
