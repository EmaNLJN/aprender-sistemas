import type {
  ProgressBackup,
  ProgressImportPlan,
  ResetOutcome,
  ResetRefusal,
} from '../../features/progress-backup';
import { BUSY, type ProgressSyncEngine } from '../../features/progress-sync';

const BUSY_REFUSAL: ResetRefusal = {
  passwordMessages: [],
  generalMessages: [BUSY],
  retryAfterSeconds: null,
  offerReload: false,
  clearPassword: false,
};

type SyncForBackup = Pick<
  ProgressSyncEngine,
  'isRunning' | 'exclusive' | 'withoutEnqueuing' | 'importFile' | 'afterOwnReset'
>;

// D1c reimplements the import and «Borrar todo» of the feature without touching Método (F8):
// the import goes to the server, and the reset enqueues nothing and loads the new epoch. While
// the engine has not booted, Método keeps what F8 does.
export function withProgressSync(backup: ProgressBackup, sync: SyncForBackup): ProgressBackup {
  const texts = new WeakMap<ProgressImportPlan, string>();
  return {
    ...backup,
    planImport(text) {
      const plan = backup.planImport(text);
      texts.set(plan, text);
      return plan;
    },
    async applyImport(plan) {
      const text = texts.get(plan);
      if (text === undefined || !sync.isRunning()) return backup.applyImport(plan);
      return { notice: await sync.importFile(text) };
    },
    resetAll(confirmation) {
      if (!sync.isRunning()) return backup.resetAll(confirmation);
      return sync.exclusive<ResetOutcome>(
        'reset',
        async () => {
          const outcome = await sync.withoutEnqueuing(() => backup.resetAll(confirmation));
          if (!('refusal' in outcome)) await sync.afterOwnReset();
          return outcome;
        },
        () => ({ refusal: BUSY_REFUSAL }),
      );
    },
  };
}
