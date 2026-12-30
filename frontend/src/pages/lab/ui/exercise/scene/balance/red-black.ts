import { counted } from '../../../../../../shared/lib/counted';

export interface Verdict {
  // How many black ones there are from the first sign to the end, or nothing if a rule is broken.
  readonly blacks: number | null;
  readonly story: string;
}

// Where the arrows of each sign lead. The place 0 is not used: a 0 means that there is nothing.
export const LEFT = [0, 2, 4, 0, 6, 0, 0] as const;
export const RIGHT = [0, 3, 5, 0, 0, 0, 0] as const;
export const SIGNS = [1, 2, 3, 4, 5, 6] as const;

export function judge(red: readonly number[]): Verdict {
  const blacks = LEFT.map(() => 0);
  for (let sign = SIGNS.length; sign >= 1; sign -= 1) {
    const [left, right] = [LEFT[sign], RIGHT[sign]];
    const other = [left, right].find((next) => red.includes(next));
    if (red.includes(sign) && other !== undefined)
      return {
        blacks: null,
        story: `El ${sign} es rojo y lleva al ${other}, que también es rojo: no se cumple la primera regla.`,
      };
    if (blacks[left] !== blacks[right]) {
      return {
        blacks: null,
        story: `Después del ${sign}, por la izquierda hay ${counted(blacks[left], 'negro', 'negros')}, y por la derecha, ${blacks[right]}: no se cumple la segunda regla.`,
      };
    }
    blacks[sign] = blacks[left] + (red.includes(sign) ? 0 : 1);
  }
  return {
    blacks: blacks[1],
    story: `Se cumplen las dos reglas: del 1 hasta el final se cruzan ${blacks[1]} carteles negros.`,
  };
}
