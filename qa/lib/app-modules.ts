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

export interface LabModule {
  labApi: unknown;
  labRunner: { run(exercise: unknown): Promise<void> };
  labCatalog: { byId: ReadonlyMap<string, unknown> };
  announceWith(notify: (message: string) => void): void;
  campaignEngine: unknown;
  systemsEngine: unknown;
  sessionStore: { getState(): { applyUser(user: { id: number }): void } };
}

// The lab, its engines and the session of one document: they share their singletons, as in the
// page. The lab sends nothing without a known account (A4 FR-012), hence the session.
const LAB_ENTRY = [
  "export * from './frontend/src/app/legacy/lab-api.ts';",
  "export { campaignEngine } from './frontend/src/entities/campaign';",
  "export { systemsEngine } from './frontend/src/entities/systems-workshop';",
  "export { sessionStore } from './frontend/src/entities/session';",
  "export { storeContent } from './frontend/src/shared/api/content';",
].join('\n');

export function loadLab(context: vm.Context, content: unknown): LabModule {
  const module = runModuleEntry<
    LabModule & { labApi: { init(): void }; storeContent(content: unknown): void }
  >(context, 'lab-entry.js', LAB_ENTRY);
  module.storeContent(content);
  module.labApi.init();
  return module;
}
