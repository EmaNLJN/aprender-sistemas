import { campaignEngine } from '../../entities/campaign';
import {
  infraModels,
  lowlevelModels,
  mergeModelGroups,
  pcModel,
  playModels,
} from '../../entities/systems-simulation';
import { systemsEngine, type SystemsWorkshop } from '../../entities/systems-workshop';
import type { SystemsModelRegistry } from '../../pages/systems';
import type { Content } from '../content/content';
import { labApi } from '../legacy/lab-api';

export const systemsModels = mergeModelGroups([
  { pc: pcModel },
  lowlevelModels,
  infraModels,
  playModels,
]) as SystemsModelRegistry;

export function allWorkshops({ workshops }: Pick<Content, 'workshops'>): SystemsWorkshop[] {
  const { pc, lowlevel, infra, play } = workshops;
  return [...pc, ...lowlevel, ...infra, ...play];
}

export function initCampaign({ campaign }: Pick<Content, 'campaign'>): string {
  const config = { exercises: [...labApi.getExercises()], worlds: campaign };
  return campaignEngine.init(config, labApi.exportState()).loadWarning;
}

export function initSystems(content: Pick<Content, 'workshops'>): string {
  return systemsEngine.init({
    workshops: allWorkshops(content),
    models: systemsModels,
    exercises: [...labApi.getExercises()],
  }).loadWarning;
}

export function refreshCampaign(): void {
  campaignEngine.refreshFromLab(labApi.exportState());
}

export function refreshSystems(): void {
  systemsEngine.refreshFromLab(labApi.exportState());
}
