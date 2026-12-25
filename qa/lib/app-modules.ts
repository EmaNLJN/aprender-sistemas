// The modules of the app that a check reads, without going through the window.* adapters.
import type vm from 'node:vm';
import type { SystemsDomain } from '../../tools/content/catalogs.ts';
import { importModule, runModuleEntry } from './sources.ts';

// Each call evaluates the slice again: another document, with its own singleton.
export function loadCampaignEngine(context: vm.Context): unknown {
  const entry = "export { campaignEngine } from './frontend/src/entities/campaign';";
  return runModuleEntry<{ campaignEngine: unknown }>(context, 'campaign.js', entry).campaignEngine;
}

export function loadSystemsEngine(context: vm.Context): unknown {
  const entry = "export { systemsEngine } from './frontend/src/entities/systems-workshop';";
  return runModuleEntry<{ systemsEngine: unknown }>(context, 'systems.js', entry).systemsEngine;
}

export async function loadSystemsModels(): Promise<Record<SystemsDomain, Record<string, unknown>>> {
  const { pcModel, lowlevelModels, infraModels, playModels } = await importModule<{
    pcModel: unknown;
    lowlevelModels: Record<string, unknown>;
    infraModels: Record<string, unknown>;
    playModels: Record<string, unknown>;
  }>('frontend/src/entities/systems-simulation/index.ts');
  return { pc: { pc: pcModel }, lowlevel: lowlevelModels, infra: infraModels, play: playModels };
}
