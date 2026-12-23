import type { StoreApi } from 'zustand/vanilla';
import { isPlainObject } from '../../../shared/lib/is-plain-object';
import type { SyncFailure, SyncTransport } from '../api/sync-transport';
import type { BootOptions } from './create-progress-sync';
import {
  BUSY,
  IMPORTED,
  IMPORT_ACCOUNT_CHANGED,
  IMPORT_EPOCH_MOVED,
  IMPORT_OUTDATED,
  IMPORT_REFUSED_PREFIX,
  IMPORT_SIGNED_OUT,
  IMPORT_TOO_LARGE,
  IMPORT_UNREACHABLE,
  IMPORT_UNREADABLE,
  NOT_IMPORTED,
} from './sync-texts';
import type { ImportQuestion, ImportSource, ProgressSyncState, V1Summary } from './types';
import { uuidV4, type FillRandom } from './uuid-v4';
import {
  archiveV1,
  exportImportBody,
  markAsImported,
  storageImportBody,
  summarizeLab,
  type ImportBody,
  type ImportTicket,
} from './v1-import';

// What the engine lends to an import.
export interface ImportHost {
  readonly transport: Pick<SyncTransport, 'importProgress'>;
  readonly state: StoreApi<ProgressSyncState>;
  readonly randomFill: FillRandom;
  opened(): Pick<BootOptions, 'userId' | 'v1'>;
  // Null until a copy or a photo says it.
  epoch(): number | null;
  nowIso(): string;
  exclusive<T>(kind: 'import', task: () => Promise<T>, whenBusy: () => T): Promise<T>;
  askForNews(): Promise<void>;
  afterFailure(failure: SyncFailure): Promise<void>;
}

// Refusals that also say something about every other request.
const CHANGES_THE_ENGINE: ReadonlySet<SyncFailure['kind']> = new Set([
  'epoch-mismatch',
  'signed-out',
  'account-mismatch',
  'disabled',
  'outdated',
]);

// A file that is not JSON has no lab to summarize: building the body says it cannot be read.
function labOf(text: string): unknown {
  try {
    const file: unknown = JSON.parse(text);
    return isPlainObject(file) ? file.lab : undefined;
  } catch {
    return undefined;
  }
}

export function createImportFlow(dependencies: ImportHost) {
  const { transport, state } = dependencies;
  let answerQuestion: ((yes: boolean) => void) | null = null;

  function askAgain(question: ImportQuestion): Promise<boolean> {
    state.setState({ importQuestion: question });
    return new Promise((resolve) => {
      answerQuestion = resolve;
    });
  }

  function failureNotice(failure: SyncFailure): string {
    switch (failure.kind) {
      case 'signed-out':
        return IMPORT_SIGNED_OUT;
      case 'epoch-mismatch':
        return IMPORT_EPOCH_MOVED;
      case 'account-mismatch':
        return IMPORT_ACCOUNT_CHANGED;
      case 'too-large':
        return IMPORT_TOO_LARGE;
      case 'outdated':
        return IMPORT_OUTDATED;
      case 'refused':
        return IMPORT_REFUSED_PREFIX + failure.message;
      default:
        return IMPORT_UNREACHABLE;
    }
  }

  async function afterFailedImport(failure: SyncFailure, uncertain: () => void): Promise<void> {
    if (failure.kind === 'offline' || failure.kind === 'error') {
      uncertain();
      // Not awaited: with the network down it would hold the notice.
      void dependencies.askForNews();
      return;
    }
    if (CHANGES_THE_ENGINE.has(failure.kind)) await dependencies.afterFailure(failure);
  }

  async function runImport(
    build: (ticket: ImportTicket) => ImportBody,
    source: ImportSource,
    summary: V1Summary,
    settled: {
      imported(ticket: ImportTicket): void;
      // The request may have reached the server: nobody knows whether it was applied.
      uncertain(): void;
    },
  ): Promise<string> {
    const { userId } = dependencies.opened();
    const epoch = dependencies.epoch();
    if (epoch === null) return IMPORT_UNREACHABLE;
    const ticket = {
      importId: uuidV4(dependencies.randomFill),
      epoch,
      confirm: false,
    };
    let body: ImportBody;
    try {
      body = build(ticket);
    } catch {
      return IMPORT_UNREADABLE;
    }
    let outcome = await transport.importProgress(body, userId);
    if (outcome.kind === 'failed' && outcome.failure.kind === 'needs-confirmation') {
      const yes = await askAgain({ source, summary, stage: 'confirm' });
      if (!yes) return NOT_IMPORTED;
      outcome = await transport.importProgress(build({ ...ticket, confirm: true }), userId);
    }
    if (outcome.kind === 'imported') {
      state.setState({ lastImport: outcome.report });
      settled.imported(ticket);
      await dependencies.askForNews();
      return IMPORTED;
    }
    await afterFailedImport(outcome.failure, settled.uncertain);
    return failureNotice(outcome.failure);
  }

  async function importV1(): Promise<void> {
    const { v1, userId } = dependencies.opened();
    const candidate = v1.candidate;
    if (candidate === null) return;
    const notice = await dependencies.exclusive(
      'import',
      () =>
        runImport(
          (ticket) => storageImportBody(candidate, v1.keys, v1.parsers, ticket),
          'storage',
          candidate.summary,
          {
            imported: (ticket) => {
              const entry = { importId: ticket.importId, importedAt: dependencies.nowIso() };
              archiveV1(v1.storage, v1.keys, userId, entry, candidate);
            },
            uncertain: () => markAsImported(v1.storage, userId),
          },
        ),
      () => BUSY,
    );
    state.setState({ importQuestion: null, importNotice: notice });
  }

  async function answerImport(yes: boolean): Promise<void> {
    const question = state.getState().importQuestion;
    if (question === null) return;
    if (question.stage === 'confirm') {
      const answer = answerQuestion;
      answerQuestion = null;
      state.setState({ importQuestion: null });
      answer?.(yes);
      return;
    }
    if (!yes) {
      state.setState({ importQuestion: null });
      return;
    }
    await importV1();
  }

  function importFile(text: string): Promise<string> {
    const { v1 } = dependencies.opened();
    return dependencies.exclusive(
      'import',
      async () => {
        const notice = await runImport(
          (ticket) => exportImportBody(text, v1.parsers, ticket),
          'export',
          summarizeLab(labOf(text)),
          { imported: () => undefined, uncertain: () => undefined },
        );
        state.setState({ importNotice: notice });
        return notice;
      },
      () => BUSY,
    );
  }

  return { answerImport, importFile };
}
