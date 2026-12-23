import {
  exerciseCatalog,
  labStore,
  type Exercise,
  type ExerciseCatalog,
  type LabImportPlan,
} from '../../entities/exercise';
import {
  buildPlaygroundProgram,
  createExerciseRunner,
  createPlaygroundTransport,
} from '../../features/run-exercise';
import {
  campaignLock,
  clearSelection,
  createLabSession,
  type LabSession,
} from '../../pages/lab/composition';
import { readLinkQuery } from '../../shared/config/url-grammar';

let session: LabSession = createLabSession();
let notifyShell: (message: string) => void = () => {};

function isLinkedMissionLocked(exercise: Exercise): boolean {
  const link = readLinkQuery(location.search);
  const lock = campaignLock(
    window.TallerCampaignEngine,
    { world: link.missionWorld, workshop: link.missionWorkshop },
    exercise,
  );
  return lock !== null;
}

export const labRunner = createExerciseRunner({
  store: labStore,
  transport: createPlaygroundTransport(),
  now: () => Date.now(),
  notify: (message) => notifyShell(message),
  isLocked: isLinkedMissionLocked,
  isCampaignMission: (exercise) =>
    Boolean(window.TallerCampaignEngine.canAttempt(exercise.id, exercise.language).worldId),
  syncSystems: () => window.TallerSystemsEngine.syncLab(labStore.exportState()),
  syncCampaign: () => window.TallerCampaignEngine.syncLab(labStore.exportState()),
  logError: (error) => console.error(error),
});

export const programBuilder = buildPlaygroundProgram;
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
  exerciseCatalog.init({
    rustLab: window.RUST_LAB || [],
    rustQuests: window.RUST_QUESTS || [],
    goLab: window.GO_LAB || [],
    goQuests: window.GO_QUESTS || [],
    systemsLowlevel: window.SYSTEMS_LOWLEVEL_LABS || [],
    systemsInfra: window.SYSTEMS_INFRA_LABS || [],
    systemsPlay: window.SYSTEMS_PLAY_LABS || [],
    systemsPc: window.SYSTEMS_PC_LABS || [],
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
