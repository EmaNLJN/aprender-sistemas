import type { CampaignImportPlan } from '../../entities/campaign';
import type { SystemsImportPlan } from '../../entities/systems-workshop';
import type {
  ProgressAreas,
  RouteArea,
  SealedArea,
  SectionArea,
  SectionPlan,
} from '../../features/progress-backup';
import type { BackupEntry } from '../../shared/lib/versioned-storage';

export interface LegacyLabProgress {
  exportState(): unknown;
  planImport(raw: unknown): SectionPlan;
  applyImport(plan: SectionPlan): unknown;
  reset(): boolean | undefined | Promise<boolean | undefined>;
  backups?(): BackupEntry[];
}

export interface LegacyProgressWindow {
  readonly TallerLab?: LegacyLabProgress;
  readonly TallerCampaign?: { sync(): void };
  readonly TallerSystems?: { sync(): void };
}

export interface EngineProgress<Plan extends SectionPlan> {
  exportState(): unknown;
  planImport(raw: unknown): Plan;
  applyImport(plan: Plan): unknown;
  reset(): { removed: boolean } | Promise<{ removed: boolean }>;
  backups(): BackupEntry[];
}

export interface ProgressSources {
  readonly route: RouteArea;
  readonly campaign: EngineProgress<CampaignImportPlan>;
  readonly systems: EngineProgress<SystemsImportPlan>;
  legacy(): LegacyProgressWindow;
}

function labArea(legacy: () => LegacyProgressWindow): SectionArea {
  return {
    exportState: () => legacy().TallerLab?.exportState(),
    planImport: (raw) => (legacy().TallerLab as LegacyLabProgress).planImport(raw),
    applyImport: (plan) => (legacy().TallerLab as LegacyLabProgress).applyImport(plan),
    reset: () => legacy().TallerLab?.reset(),
    backups: () => legacy().TallerLab?.backups?.() ?? [],
  };
}

function engineArea<Plan extends SectionPlan>(
  engine: EngineProgress<Plan>,
  syncDerivedSeals: () => void,
): SealedArea {
  return {
    exportState: () => engine.exportState(),
    planImport: (raw) => engine.planImport(raw),
    applyImport: (plan) => engine.applyImport(plan as Plan),
    reset: async () => (await engine.reset()).removed,
    backups: () => engine.backups(),
    syncDerivedSeals,
  };
}

export function createProgressAreas({
  route,
  campaign,
  systems,
  legacy,
}: ProgressSources): ProgressAreas {
  return {
    route,
    lab: labArea(legacy),
    campaign: engineArea(campaign, () => legacy().TallerCampaign?.sync()),
    systems: engineArea(systems, () => legacy().TallerSystems?.sync()),
  };
}
