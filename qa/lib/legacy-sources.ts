// Rutas y orden de carga de las fuentes legacy en los contextos vm de los checks.
// Cada loadX evalúa sus archivos con runSource en el orden que exigen las
// dependencias por window.* (ver qa/load-order-check.ts); los checks no repiten listas.
import type vm from 'node:vm';
import { SYSTEMS_DOMAINS, type SystemsDomain } from '../../tools/content/catalogs.ts';
import { runModuleEntry, runSource, type RunOptions } from './sources.ts';

// Contenido del recorrido, ejercicios, desafíos y mundos: un adaptador publica los 7 globals.
export const CATALOGS_SOURCE = 'frontend/src/app/legacy/register-catalogs.ts';
export const APP_SHELL_SOURCE = 'frontend/app.js';
export const LAB_SOURCE = 'frontend/src/app/legacy/lab-api.ts';
export const CAMPAIGN_ENGINE_SOURCE = 'frontend/src/app/legacy/register-campaign-engine.ts';
export const CAMPAIGN_ADAPTER_SOURCE = 'frontend/src/app/legacy/register-campaign.tsx';
export const SYSTEMS_ENGINE_SOURCE = 'frontend/src/app/legacy/register-systems-engine.ts';

// Ejercicios del recorrido y desafíos de campaña.
export const LAB_EXERCISE_SOURCES: readonly string[] = [CATALOGS_SOURCE];

export { SYSTEMS_DOMAINS, type SystemsDomain };

// Cada dominio tiene un adaptador que publica su catálogo, sus modelos y sus núcleos.
export function systemsDomainSources(domain: SystemsDomain): readonly string[] {
  return [`frontend/src/app/legacy/register-systems-${domain}.ts`];
}

export const SYSTEMS_CATALOG_SOURCES: readonly string[] =
  SYSTEMS_DOMAINS.flatMap(systemsDomainSources);

function runAdapter(context: vm.Context, source: string, options?: RunOptions): void {
  runSource(context, source, { ...options, withContent: true });
}

export function loadGuideContent(context: vm.Context): void {
  runAdapter(context, CATALOGS_SOURCE);
}

export interface ShellProgressBackup {
  exportProgress(): { fileName: string; text: string };
}

export interface AppShellRouteStore {
  getProgress(): {
    language: 'rust' | 'go';
    favorites: string[];
    completed: string[];
    notes: Record<'rust' | 'go', { learned: string; next: string }>;
  };
  save(): boolean;
  reset(): boolean;
  toggleMark(collection: 'completed' | 'milestones' | 'favorites', id: string): boolean;
}

export interface AppShellModule {
  startApp(progressBackup: ShellProgressBackup): void;
  routeStore: AppShellRouteStore;
  createProgressBackup(options: {
    guide: unknown;
    areas: unknown;
    sessionResets: readonly (() => void)[];
  }): ShellProgressBackup;
  createProgressAreas(sources: {
    route: unknown;
    campaign: unknown;
    systems: unknown;
    legacy(): unknown;
  }): unknown;
}

const APP_SHELL_ENTRY = [
  `export { startApp } from './${APP_SHELL_SOURCE}';`,
  "export { routeStore } from './frontend/src/entities/guide';",
  "export { createProgressBackup } from './frontend/src/features/progress-backup';",
  "export { createProgressAreas } from './frontend/src/app/progress-backup/progress-areas';",
].join('\n');

export function loadAppShell(context: vm.Context): AppShellModule {
  return runModuleEntry<AppShellModule>(context, 'app-shell-entry.js', APP_SHELL_ENTRY);
}

export function loadLabExercises(context: vm.Context): void {
  runAdapter(context, CATALOGS_SOURCE);
}

export function loadSystemsDomain(
  context: vm.Context,
  domain: SystemsDomain,
  options?: RunOptions,
): void {
  for (const source of systemsDomainSources(domain)) runAdapter(context, source, options);
}

export function loadSystemsCatalogs(context: vm.Context): void {
  for (const domain of SYSTEMS_DOMAINS) loadSystemsDomain(context, domain);
}

// Todo lo que TallerLab.init() lee: ejercicios, desafíos y núcleos de Sistemas.
export function loadLabCatalogs(context: vm.Context): void {
  loadLabExercises(context);
  loadSystemsCatalogs(context);
}

export function loadCampaignWorlds(context: vm.Context): void {
  runAdapter(context, CATALOGS_SOURCE);
}

export interface LabModule {
  labApi: { init(): void };
  labRunner: { run(exercise: unknown): Promise<void> };
  labCatalog: { byId: ReadonlyMap<string, unknown> };
  announceWith(notify: (message: string) => void): void;
  sessionStore: { getState(): { applyUser(user: { id: number }): void } };
}

// The lab sends nothing without a known account (A4 FR-012), so a check needs to reach the session.
const LAB_ENTRY = [
  `export * from './${LAB_SOURCE}';`,
  "export { sessionStore } from './frontend/src/entities/session';",
].join('\n');

// lab-api.ts is the part of window.TallerLab that does not draw: the check publishes it
// as app.js finds it, without the page, and starts it like startApp().
export function loadLab(context: vm.Context): LabModule {
  const module = runModuleEntry<LabModule>(context, 'lab-entry.js', LAB_ENTRY);
  (context.window as { TallerLab?: unknown }).TallerLab = module.labApi;
  module.labApi.init();
  return module;
}

export function loadCampaignEngine(context: vm.Context): void {
  runSource(context, CAMPAIGN_ENGINE_SOURCE);
}

export function loadSystemsEngine(context: vm.Context): void {
  runSource(context, SYSTEMS_ENGINE_SOURCE);
}
