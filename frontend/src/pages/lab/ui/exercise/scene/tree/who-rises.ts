export interface Sides {
  readonly less: readonly number[];
  readonly more: readonly number[];
}

export interface Rise {
  readonly keepsOrder: boolean;
  // Who ended up on the wrong side.
  readonly misplaced: readonly number[];
  readonly story: string;
}

export const GONE = 40;
const LESS = [5, 15, 25] as const;
const MORE = [55, 60, 70, 85] as const;
export const SCORES = [...LESS, ...MORE] as const;

// Who is left on each side of the empty place when one of them goes up.
export function bothSides(top: number | null): Sides {
  return {
    less: LESS.filter((score) => score !== top),
    more: MORE.filter((score) => score !== top),
  };
}

function listOf(scores: readonly number[]): string {
  const names = scores.map((score) => `el ${score}`);
  if (names.length === 1) return names[0];
  return `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
}

function complaint(scores: readonly number[], side: string, one: string, many: string): string {
  return scores.length === 1
    ? `${listOf(scores)} queda en ${side}, y es ${one}`
    : `${listOf(scores)} quedan en ${side}, y son ${many}`;
}

export function riseTo(top: number): Rise {
  const { less, more } = bothSides(top);
  const tooBig = less.filter((score) => score > top);
  const tooSmall = more.filter((score) => score < top);
  const misplaced = [...tooBig, ...tooSmall];
  if (misplaced.length === 0)
    return {
      keepsOrder: true,
      misplaced,
      story: `Con el ${top} arriba, el orden se mantiene.`,
    };
  const reason =
    tooBig.length > 0
      ? complaint(tooBig, 'Menos', 'mayor', 'mayores')
      : complaint(tooSmall, 'Mas', 'menor', 'menores');
  return {
    keepsOrder: false,
    misplaced,
    story: `Con el ${top} arriba, ${reason}. Se rompe el orden.`,
  };
}
