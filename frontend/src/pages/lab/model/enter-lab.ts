import type { ExerciseCatalog, ExerciseLanguage } from '../../../entities/exercise';
import type { LinkQuery } from '../../../shared/config/url-grammar';
import type { LabSession } from './lab-session';
import type { MissionLink } from './types';

export const showExercise: (
  exercise: { id: string; language: string },
  link: MissionLink,
) => void = () => {
  throw new Error('not implemented');
};

export const enterLab: (
  session: LabSession,
  language: ExerciseLanguage,
  link: LinkQuery,
  catalog: ExerciseCatalog,
) => LabSession = () => {
  throw new Error('not implemented');
};
