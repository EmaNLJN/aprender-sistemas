export interface Round {
  readonly passes: number;
  readonly passed: number;
  // Who has the potato goes first, and who just passed it, last.
  readonly line: readonly number[];
  readonly over: boolean;
  readonly story: string;
}

export const PEOPLE = [4, 8, 2, 9, 5] as const;

export const startRound = (passes: number): Round => ({
  passes,
  passed: 0,
  line: PEOPLE,
  over: false,
  story: `El ${PEOPLE[0]} tiene la papa.`,
});

export function step(round: Round): Round {
  const { passes, passed, line } = round;
  const [holder, ...others] = line;
  if (passed < passes)
    return {
      ...round,
      passed: passed + 1,
      line: [...others, holder],
      story: `El ${holder} pasó la papa, y volvió al final. Ahora la tiene el ${others[0]}.`,
    };
  const out = `La música se detuvo: sale el ${holder}.`;
  const over = others.length === 1;
  return {
    ...round,
    passed: 0,
    line: others,
    over,
    story: over
      ? `${out} Queda una sola persona: gana el ${others[0]}.`
      : `${out} Ahora la papa la tiene el ${others[0]}.`,
  };
}
