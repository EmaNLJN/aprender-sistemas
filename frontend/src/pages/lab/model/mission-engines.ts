import { campaignEngine } from '../../../entities/campaign';
import { labStore, syncAfterRun } from '../../../entities/exercise';
import { systemsEngine } from '../../../entities/systems-workshop';

export function refreshMissionEngines(): void {
  campaignEngine.refreshFromLab(labStore.exportState());
  systemsEngine.refreshFromLab(labStore.exportState());
}

export function saveLab(): boolean {
  const saved = labStore.save();
  refreshMissionEngines();
  return saved;
}

export function syncAfterPrediction(
  exercise: { id: string; language: string },
  notify: (message: string) => void,
): void {
  syncAfterRun({
    syncSystems: () => systemsEngine.syncLab(labStore.exportState()),
    syncCampaign: () => campaignEngine.syncLab(labStore.exportState()),
    isCampaignMission: () =>
      Boolean(campaignEngine.canAttempt(exercise.id, exercise.language).worldId),
    notify,
    logError: (error) => console.error(error),
    formatXp: (xp) => `+${xp} XP por razonar tu predicción.`,
  });
}
