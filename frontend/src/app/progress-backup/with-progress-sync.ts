import {
  ImportRefusal,
  type AreaName,
  ProgressBackup,
  ProgressImportPlan,
  ResetOutcome,
  ResetRefusal,
  ServerReset,
} from '../../features/progress-backup';
import {
  BUSY,
  IMPORTED,
  UNSENT_FILE_FORMAT,
  type ProgressSyncEngine,
} from '../../features/progress-sync';
import { isPlainObject } from '../../shared/lib/is-plain-object';

const UNSENT_COPY =
  'Ese archivo es una copia de cambios sin enviar: el taller no lo puede importar.';

// It holds operations, not progress: the import would find nothing in it and say it went through.
function refuseUnsentCopy(text: string): void {
  const file: unknown = JSON.parse(text);
  if (isPlainObject(file) && file.format === UNSENT_FILE_FORMAT) {
    throw new ImportRefusal(UNSENT_COPY);
  }
}

const BUSY_REFUSAL: ResetRefusal = {
  passwordMessages: [],
  generalMessages: [BUSY],
  retryAfterSeconds: null,
  offerReload: false,
  clearPassword: false,
};

const NOTICE_AREAS: readonly AreaName[] = ['recorrido', 'laboratorio', 'campaña', 'Sistemas'];

// ADR 0003, decision 4: the same sentence as the import without the server.
function noticeOfImport(notice: string, plan: ProgressImportPlan): string {
  if (notice !== IMPORTED) return notice;
  const lossy = new Set(plan.sections.filter((item) => item.plan.lossy).map((item) => item.area));
  if (plan.route.lossy) lossy.add('recorrido');
  const areas = NOTICE_AREAS.filter((area) => lossy.has(area));
  if (areas.length === 0) return notice;
  return `${notice} Se omitieron datos que esta versión no reconoce: ${areas.join(', ')}.`;
}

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
      refuseUnsentCopy(text);
      const plan = backup.planImport(text);
      texts.set(plan, text);
      return plan;
    },
    async applyImport(plan) {
      const text = texts.get(plan);
      if (text === undefined || !sync.isRunning()) return backup.applyImport(plan);
      return { notice: noticeOfImport(await sync.importFile(text), plan) };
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
