import { campaignEngine } from '../../entities/campaign';
import {
  exerciseCatalog,
  labStore,
  type Exercise,
  type ExerciseCatalog,
  type LabImportPlan,
} from '../../entities/exercise';
import { systemsEngine } from '../../entities/systems-workshop';
import { createExerciseRunner, type ApiRunProgress } from '../../features/run-exercise';
import {
  campaignLock,
  clearSelection,
  createLabSession,
  type LabSession,
} from '../../pages/lab/composition';
import { readLinkQuery } from '../../shared/config/url-grammar';
import { getContent } from '../content/content';
import { labTransport } from './server-execution';

let session: LabSession = createLabSession();
let notifyShell: (message: string) => void = () => {};

function isLinkedMissionLocked(exercise: Exercise): boolean {
  const link = readLinkQuery(location.search);
  const lock = campaignLock(
    campaignEngine,
    { world: link.missionWorld, workshop: link.missionWorkshop },
    exercise,
  );
  return lock !== null;
}

export const labRunner = createExerciseRunner<ApiRunProgress>({
  store: labStore,
  transport: labTransport,
  now: () => Date.now(),
  notify: (message) => notifyShell(message),
  isLocked: isLinkedMissionLocked,
  isCampaignMission: (exercise) =>
    Boolean(campaignEngine.canAttempt(exercise.id, exercise.language).worldId),
  syncSystems: () => systemsEngine.syncLab(labStore.exportState()),
  syncCampaign: () => campaignEngine.syncLab(labStore.exportState()),
  logError: (error) => console.error(error),
});

export const labCatalog: ExerciseCatalog = exerciseCatalog;

export function currentLabSession(): LabSession {
  return session;
}

export function keepLabSession(next: LabSession): void {
  session = next;
}

export function announceWith(notify: (message: string) => void): void {
  notifyShell = notify;
}

function init(): void {
  const { essentials, lab, quests, cores } = getContent();
  exerciseCatalog.init({
    rustEssentials: essentials.rust,
    goEssentials: essentials.go,
    rustLab: lab.rust,
    rustQuests: quests.rust,
    goLab: lab.go,
    goQuests: quests.go,
    systemsLowlevel: cores.lowlevel,
    systemsInfra: cores.infra,
    systemsPlay: cores.play,
    systemsPc: cores.pc,
  });
  // Loading never writes: the first write is an action of the student.
  labStore.open(exerciseCatalog);
}

function reset(): boolean {
  const removed = labStore.reset();
  session = clearSelection(session);
  labRunner.abort();
  return removed;
}

export const labApi = {
  init,
  loadWarning: () => labStore.loadWarning(),
  getExercises: (): readonly Exercise[] => exerciseCatalog.exercises,
  exportState: () => labStore.exportState(),
  planImport: (raw: unknown) => labStore.planImport(raw),
  applyImport: (plan: LabImportPlan) => labStore.applyImport(plan),
  backups: () => labStore.backups(),
  reset,
};
