import { blankRouteProgress } from '../../../entities/guide';
import type {
  BackupListing,
  ProgressBackup,
  ProgressFile,
  ProgressImportPlan,
  ProgressNotice,
  ResetConfirmation,
  ResetOutcome,
} from '../../../features/progress-backup';

const PLAN: ProgressImportPlan = {
  route: { state: blankRouteProgress(), lossy: false },
  sections: [],
};

export class ProgressBackupDouble implements ProgressBackup {
  readonly calls: string[] = [];
  backups: BackupListing[] = [];
  exportedFile: ProgressFile = {
    fileName: 'taller-progreso-2026-03-04.json',
    text: '{\n  "version": 1\n}',
  };
  importNotice = 'Copia importada y combinada con tu avance actual.';
  resetNotice = 'Progreso reiniciado. Un nuevo comienzo.';
  planFailure: Error | null = null;
  applyFailure: Error | null = null;
  resetOutcomes: ResetOutcome[] = [];
  confirmations: (ResetConfirmation | undefined)[] = [];
  hold: Promise<void> | null = null;
  onApplyImport: () => void = () => undefined;
  onResetAll: () => void = () => undefined;

  exportProgress(): ProgressFile {
    this.calls.push('exportProgress');
    return this.exportedFile;
  }

  listBackups(): BackupListing[] {
    return this.backups;
  }

  readBackup(key: string): ProgressFile | undefined {
    this.calls.push(`readBackup ${key}`);
    const backup = this.backups.find((item) => item.key === key);
    return backup === undefined ? undefined : { fileName: 'respaldo.json', text: backup.text };
  }

  planImport(text: string): ProgressImportPlan {
    this.calls.push(`planImport ${text}`);
    if (this.planFailure !== null) throw this.planFailure;
    return PLAN;
  }

  async applyImport(): Promise<ProgressNotice> {
    this.calls.push('applyImport');
    if (this.applyFailure !== null) throw this.applyFailure;
    this.onApplyImport();
    return { notice: this.importNotice };
  }

  async resetAll(confirmation?: ResetConfirmation): Promise<ResetOutcome> {
    this.calls.push('resetAll');
    this.confirmations.push(confirmation);
    if (this.hold !== null) await this.hold;
    const queued = this.resetOutcomes.shift();
    if (queued !== undefined) return queued;
    this.onResetAll();
    return { notice: this.resetNotice };
  }
}
