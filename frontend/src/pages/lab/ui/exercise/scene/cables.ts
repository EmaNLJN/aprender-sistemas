export const WEIGHTS = [128, 64, 32, 16, 8, 4, 2, 1] as const;
export const EVERY_CABLE = 255;

export function isLit(number: number, weight: number): boolean {
  return (number & weight) !== 0;
}
