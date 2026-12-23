import type { ExerciseLanguage } from '../../../entities/exercise';

export interface LabWorkshop {
  id: string;
  title: string;
  code: Readonly<Record<ExerciseLanguage, string>>;
  related?: Readonly<Record<string, readonly string[]>>;
}

export interface MissionLink {
  readonly world: string | null;
  readonly workshop: string | null;
}
