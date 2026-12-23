// Rutas y orden de carga de las fuentes legacy en los contextos vm de los checks.
// Cada loadX evalúa sus archivos con runSource en el orden que exigen las
// dependencias por window.* (ver qa/load-order-check.ts); los checks no repiten listas.
import type vm from 'node:vm';
import { SYSTEMS_DOMAINS, type SystemsDomain } from '../../tools/content/catalogs.ts';
import {
  runModule,
  runModuleEntry,
  runSource,
  runSourceGroup,
  type RunOptions,
} from './sources.ts';

export type Language = 'rust' | 'go';

// Contenido del recorrido, ejercicios, desafíos y mundos: un adaptador publica los 7 globals.
export const CATALOGS_SOURCE = 'frontend/src/app/legacy/register-catalogs.ts';
export const APP_SHELL_SOURCE = 'frontend/app.js';
export const LAB_SOURCE = 'frontend/lab.js';
export const CAMPAIGN_ENGINE_SOURCE = 'frontend/src/app/legacy/register-campaign-engine.ts';
export const CAMPAIGN_BRIDGES_SOURCE = 'frontend/src/app/legacy/campaign-bridges.ts';
export const CAMPAIGN_ADAPTER_SOURCE = 'frontend/src/app/legacy/register-campaign.tsx';
export const SYSTEMS_ENGINE_SOURCE = 'frontend/src/app/legacy/register-systems-engine.ts';
export const SYSTEMS_UI_SOURCE = 'frontend/src/app/legacy/register-systems.tsx';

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

export interface AppShellRouteStore {
  getProgress(): { favorites: string[]; completed: string[] };
  save(): boolean;
  toggleMark(collection: 'completed' | 'milestones' | 'favorites', id: string): boolean;
}

export interface AppShellModule {
  startApp(): void;
  routeStore: AppShellRouteStore;
}

const APP_SHELL_ENTRY = [
  `export { startApp } from './${APP_SHELL_SOURCE}';`,
  "export { routeStore } from './frontend/src/entities/guide';",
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

// Todo lo que lab.js lee al evaluarse: ejercicios, desafíos y núcleos de Sistemas.
export function loadLabCatalogs(context: vm.Context): void {
  loadLabExercises(context);
  loadSystemsCatalogs(context);
}

export function loadCampaignWorlds(context: vm.Context): void {
  runAdapter(context, CATALOGS_SOURCE);
}

export function loadLab(context: vm.Context): void {
  runSource(context, LAB_SOURCE);
  (context.window as { TallerLab: { init(): void } }).TallerLab.init();
}

export function loadCampaignEngine(context: vm.Context): void {
  runSource(context, CAMPAIGN_ENGINE_SOURCE);
}

export function loadCampaignBridges<T>(context: vm.Context): T {
  return runModule<{ campaignBridges: T }>(context, CAMPAIGN_BRIDGES_SOURCE).campaignBridges;
}

export function loadSystemsEngine(context: vm.Context): void {
  runSource(context, SYSTEMS_ENGINE_SOURCE);
}

export function loadSystemsUi(context: vm.Context): void {
  runSourceGroup(context, [SYSTEMS_ENGINE_SOURCE, SYSTEMS_UI_SOURCE]);
}
