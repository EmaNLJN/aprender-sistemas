import { counted } from '../../../../../../shared/lib/counted';
import { joinWithAnd } from '../../../../../../shared/lib/join-with-and';
import { WEIGHTS, isLit } from '../cables';

export const WANTED = 0b10110010;

function listOf(weights: readonly number[]): string {
  if (weights.length === 1) return `el de ${weights[0]}`;
  return `los de ${joinWithAnd(weights.map(String))}`;
}

export function compare(photo: number): string {
  const different = WEIGHTS.filter((weight) => isLit(photo ^ WANTED, weight));
  if (different.length === 0) return 'Las dos huellas son iguales: ningún cable distinto.';
  const cables = counted(different.length, 'cable distinto', 'cables distintos');
  return `Hay ${cables}: ${listOf(different)}.`;
}
