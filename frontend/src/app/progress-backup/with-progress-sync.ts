import type {
  ProgressBackup,
  ProgressImportPlan,
  ResetOutcome,
  ResetRefusal,
  ServerReset,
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
  'isRunning' | 'exclusive' | 'beginOwnReset' | 'importFile' | 'afterOwnReset'
>;

// The engine keeps enqueuing while the server answers: only what is cleared after its yes is left out.
export function beginningOwnReset(
  serverReset: ServerReset,
  sync: Pick<SyncForBackup, 'isRunning' | 'beginOwnReset'>,
): ServerReset {
  return async (confirmation) => {
    const answer = await serverReset(confirmation);
    if (answer.confirmed && sync.isRunning()) sync.beginOwnReset();
    return answer;
  };
}

// D1c reimplements the import and «Borrar todo» of the feature without touching Método (F8):
// the import goes to the server, and the reset loads the new epoch. While the engine has not booted,
// Método keeps what F8 does.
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
          try {
            return await backup.resetAll(confirmation);
          } finally {
            // Does nothing unless the server confirmed: it cleared even if clearing here failed.
            await sync.afterOwnReset();
          }
        },
        () => ({ refusal: BUSY_REFUSAL }),
      );
    },
  };
}
