import { campaignEngine } from '../../../entities/campaign';
import {
  ensureRecord,
  labStore,
  type ExerciseCatalog,
  type ExerciseLanguage,
} from '../../../entities/exercise';
import type { LinkQuery } from '../../../shared/config/url-grammar';
import { openLabSession, type LabSession } from './lab-session';
import { campaignLock } from './mission-bridges';
import { refreshMissionEngines } from './mission-engines';
import type { MissionLink } from './types';

export function showExercise(exercise: { id: string; language: string }, link: MissionLink): void {
  if (!campaignLock(campaignEngine, link, exercise)) {
    ensureRecord(labStore.getProgress(), exercise.id);
  }
}

export function enterLab(
  session: LabSession,
  language: ExerciseLanguage,
  link: LinkQuery,
  catalog: ExerciseCatalog,
): LabSession {
  const saved = labStore.getProgress().selected[language];
  const opened = openLabSession(session, language, link, catalog, saved);
  refreshMissionEngines();
  const exercise =
    opened.mode === 'exercise' && opened.selectedId
      ? catalog.byId.get(opened.selectedId)
      : undefined;
  if (exercise) showExercise(exercise, opened.link);
  return opened;
}
