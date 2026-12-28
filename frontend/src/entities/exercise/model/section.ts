import {
  ESSENTIALS_LEVEL,
  EXERCISE_LEVEL_LABELS,
  type ExerciseLevelId,
} from '../../../shared/config/levels';
import { levelOf } from './selectors';
import type { Exercise } from './types';

export type SectionId = ExerciseLevelId | 'diy';

export const SECTION_LABELS: Record<SectionId, string> = {
  ...EXERCISE_LEVEL_LABELS,
  diy: 'Construilo vos',
};

const DIY_TOPIC_MARK = '-essentials-diy-';

export function sectionOf(exercise: Pick<Exercise, 'level' | 'stage' | 'topicId'>): SectionId {
  const level = levelOf(exercise);
  return level === ESSENTIALS_LEVEL && exercise.topicId.includes(DIY_TOPIC_MARK) ? 'diy' : level;
}
