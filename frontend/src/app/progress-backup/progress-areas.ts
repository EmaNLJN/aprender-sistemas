import type { CampaignImportPlan } from '../../entities/campaign';
import type { SystemsImportPlan } from '../../entities/systems-workshop';
import type { ProgressAreas, RouteArea, SectionPlan } from '../../features/progress-backup';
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

export const createProgressAreas: (sources: ProgressSources) => ProgressAreas = () => {
  throw new Error('not implemented');
};
