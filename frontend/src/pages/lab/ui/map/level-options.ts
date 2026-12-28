import type { ExerciseLevelId } from '../../../../shared/config/levels';
import type { LevelFilter } from '../../model/map-selectors';

export const LEVELS: readonly (readonly [ExerciseLevelId, string, string])[] = [
  ['essentials', 'Esenciales', 'Tus primeros pasos'],
  ['beginner', 'Inicial', 'Entendé las piezas'],
  ['medium', 'Intermedio', 'Conectá las ideas'],
  ['advanced', 'Avanzado', 'Elegí con criterio'],
  ['expert', 'Experto', 'Razoná sobre los límites'],
];

export function levelHeading(level: LevelFilter): string {
  return LEVELS.find(([id]) => id === level)?.[2] ?? 'A tu ritmo';
}
