import { challenge } from './challenge.ts';
import { aNumber, number, numbers, numbersBy, type Input } from './inputs.ts';

type Numbers = Input<readonly number[]>;

const MILLION_MILLIONS = 1_000_000_000_000;
const MANY = 200_000;

const big = (count: number, valueAt: (i: number) => number, rule: string, say: string): Numbers =>
  numbersBy({ count, valueAt, rust: rule, go: rule, say });

// Scheduler: at which step the asked program ends, when all of them take turns in a ring.
export default challenge<[readonly number[], number, number], bigint>({
  number: 430,
  rust: 'cuando_termina',
  go: 'cuandoTermina',
  wants: aNumber,
  oracle: (needs, turn, asked) => {
    const ring = needs.map((left, id) => ({ id, left }));
    let step = 0n;
    for (;;) {
      const program = ring.shift()!;
      const used = Math.min(program.left, turn);
      step += BigInt(used);
      if (program.left > used) ring.push({ id: program.id, left: program.left - used });
      else if (program.id === asked) return step;
    }
  },
  quick: (needs, turn, asked) => {
    // Splits the time in three: those who leave early, the full rounds of the rest, and the last one.
    const slice = BigInt(turn);
    const turnsFor = (need: number) => (BigInt(need) + slice - 1n) / slice;
    const lastRound = turnsFor(needs[asked]);
    const before = (lastRound - 1n) * slice;
    let step = 0n;
    for (const need of needs) step += turnsFor(need) < lastRound ? BigInt(need) : before;
    for (const [id, need] of needs.entries()) {
      const rest = BigInt(need) - before;
      if (id <= asked && rest > 0n) step += rest < slice ? rest : slice;
    }
    return step;
  },
  random: (random) => {
    const needs = Array.from({ length: random(1, 6) }, () => random(1, 12));
    return [needs, random(1, 5), random(0, needs.length - 1)];
  },
  say: (needs, turn, asked) =>
    `Pasos que le faltan a cada programa: ${needs}. El turno es de ${turn}. Preguntan por el que está en el lugar ${asked}, contando desde 0`,
  cases: [
    ['ejemplo', numbers(3, 1, 2), number(2), number(0)],
    ['ejemplo', numbers(2, 4), number(3), number(1)],
    ['ejemplo', numbers(5, 5, 5), number(10), number(1)],
    ['mejor', numbers(7), number(100), number(0)],
    ['borde', numbers(1), number(1), number(0)],
    ['borde', numbers(10), number(3), number(0)],
    ['borde', numbers(4, 4, 4), number(4), number(0)],
    ['borde', numbers(4, 4, 4), number(4), number(2)],
    ['borde', numbers(6, 6), number(3), number(0)],
    ['borde', numbers(6, 6), number(3), number(1)],
    ['borde', numbers(1, 9, 9, 9), number(2), number(0)],
    ['borde', numbers(9, 9, 9, 1), number(2), number(3)],
    ['borde', numbers(5, 1, 1), number(1), number(0)],
    ['tipico', numbers(1, 1, 5), number(1), number(2)],
    ['tipico', numbers(8, 3, 8), number(3), number(1)],
    ['tipico', numbers(2, 9, 4, 7), number(3), number(2)],
    ['tipico', numbers(10, 10, 10, 10), number(3), number(1)],
    ['borde', numbers(3, 6, 9, 12), number(3), number(2)],
    ['tipico', numbers(12, 5, 7, 1, 20, 3), number(4), number(0)],
    ['tipico', numbers(12, 5, 7, 1, 20, 3), number(4), number(2)],
    ['tipico', numbers(12, 5, 7, 1, 20, 3), number(4), number(4)],
    ['tipico', numbers(12, 5, 7, 1, 20, 3), number(4), number(5)],
    ['tipico', numbers(1, 2, 3, 4, 5, 6, 7, 8), number(1), number(4)],
    ['tipico', numbers(100, 1, 100, 1, 100), number(7), number(2)],
    ['tipico', numbers(15, 14, 16, 15), number(5), number(3)],
    ['borde', numbers(2, 3), number(1_000_000_000), number(0)],
    ['borde', numbers(MILLION_MILLIONS), number(1_000_000_000), number(0)],
    [
      'borde',
      numbers(MILLION_MILLIONS, 999_999_999_999, MILLION_MILLIONS),
      number(1_000_000_000),
      number(1),
    ],
    [
      'peor',
      big(
        MANY,
        () => MILLION_MILLIONS,
        '1000000000000 + i * 0',
        '200 000 programas, y a cada uno le falta 1 000 000 000 000',
      ),
      number(1),
      number(MANY - 1),
    ],
    [
      'peor',
      big(MANY, (i) => i + 1, 'i + 1', '200 000 programas: les falta 1, 2, 3… hasta 200 000'),
      number(1),
      number(MANY - 1),
    ],
    [
      'peor',
      big(
        MANY,
        (i) => MILLION_MILLIONS - i,
        '1000000000000 - i',
        '200 000 programas: les falta 1 000 000 000 000, uno menos, dos menos y así',
      ),
      number(1),
      number(100_000),
    ],
    [
      'peor',
      numbersBy({
        count: MANY,
        valueAt: (i) => (i % 2 === 0 ? MILLION_MILLIONS : 1),
        rust: 'if i % 2 == 0 { 1000000000000 } else { 1 }',
        go: '1 + 999999999999*((i+1)%2)',
        say: '200 000 programas: les falta 1 000 000 000 000 y 1, intercalados',
      }),
      number(1),
      number(0),
    ],
    [
      'peor',
      big(
        MANY,
        (i) => (i + 1) * 5_000_000,
        '(i + 1) * 5000000',
        '200 000 programas: les falta 5 000 000, 10 000 000, 15 000 000 y así',
      ),
      number(1_000_000_000),
      number(MANY - 1),
    ],
  ],
});
