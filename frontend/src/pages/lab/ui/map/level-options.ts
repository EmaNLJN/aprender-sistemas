import type { SectionId } from '../../../../entities/exercise';
import type { LevelFilter } from '../../model/map-selectors';

export const LEVELS: readonly (readonly [SectionId, string, string])[] = [
  ['essentials', 'Esenciales', 'Tus primeros pasos'],
  ['diy', 'DIY', 'Construilo vos, de cero'],
  ['beginner', 'Inicial', 'Entendé las piezas'],
  ['medium', 'Intermedio', 'Conectá las ideas'],
  ['advanced', 'Avanzado', 'Elegí con criterio'],
  ['expert', 'Experto', 'Razoná sobre los límites'],
];

export function levelHeading(level: LevelFilter): string {
  return LEVELS.find(([id]) => id === level)?.[2] ?? 'A tu ritmo';
}
