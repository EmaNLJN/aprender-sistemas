import type { CampaignImportPlan, CampaignLabState } from '../../entities/campaign';
import type { SystemsImportPlan } from '../../entities/systems-workshop';
import type {
  ProgressAreas,
  RouteArea,
  SealedArea,
  SectionArea,
  SectionPlan,
} from '../../features/progress-backup';
import type { BackupEntry } from '../../shared/lib/versioned-storage';

export interface LabProgress<Plan extends SectionPlan> {
  exportState(): CampaignLabState;
  planImport(raw: unknown): Plan;
  applyImport(plan: Plan): unknown;
  reset(): boolean;
  backups(): BackupEntry[];
}

export interface EngineProgress<Plan extends SectionPlan> {
  exportState(): unknown;
  planImport(raw: unknown): Plan;
  applyImport(plan: Plan): unknown;
  reset(): { removed: boolean } | Promise<{ removed: boolean }>;
  backups(): BackupEntry[];
  syncLab(lab: CampaignLabState): unknown;
}

export interface ProgressSources<LabPlan extends SectionPlan> {
  readonly route: RouteArea;
  readonly lab: LabProgress<LabPlan>;
  readonly campaign: EngineProgress<CampaignImportPlan>;
  readonly systems: EngineProgress<SystemsImportPlan>;
}

function labArea<Plan extends SectionPlan>(lab: LabProgress<Plan>): SectionArea {
  return {
    exportState: () => lab.exportState(),
    planImport: (raw) => lab.planImport(raw),
    applyImport: (plan) => lab.applyImport(plan as Plan),
    reset: () => lab.reset(),
    backups: () => lab.backups(),
  };
}

function engineArea<Plan extends SectionPlan>(
  engine: EngineProgress<Plan>,
  lab: { exportState(): CampaignLabState },
): SealedArea {
  return {
    exportState: () => engine.exportState(),
    planImport: (raw) => engine.planImport(raw),
    applyImport: (plan) => engine.applyImport(plan as Plan),
    reset: async () => (await engine.reset()).removed,
    backups: () => engine.backups(),
    syncDerivedSeals: () => void engine.syncLab(lab.exportState()),
  };
}

export function createProgressAreas<LabPlan extends SectionPlan>({
  route,
  lab,
  campaign,
  systems,
}: ProgressSources<LabPlan>): ProgressAreas {
  return {
    route,
    lab: labArea(lab),
    campaign: engineArea(campaign, lab),
    systems: engineArea(systems, lab),
  };
}
