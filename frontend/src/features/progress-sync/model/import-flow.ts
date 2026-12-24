import type { StoreApi } from 'zustand/vanilla';
import { isLosslessNormalization } from '../../../shared/lib/is-lossless-normalization';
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
import type {
  ImportQuestion,
  ImportReport,
  ImportSource,
  ProgressSyncState,
  ReportEntry,
  V1Summary,
} from './types';
import { uuidV4, type FillRandom } from './uuid-v4';
import {
  archiveV1,
  exportImportBody,
  isImportedByOtherAccount,
  markAsImported,
  storageImportBody,
  summarizeLab,
  V1_SECTIONS,
  withdrawImport,
  type ImportBody,
  type ImportTicket,
  type V1Candidate,
  type V1Parsers,
  type V1Section,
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

// Without one of these, the server may have applied the import.
function mayHaveApplied(failure: SyncFailure): boolean {
  return failure.kind === 'offline' || failure.kind === 'error';
}

// What each way of importing does around the request.
interface ImportSteps {
  // Asked again at each «Sí»: the question may have been open while another account imported.
  stillOffered(): boolean;
  // Before each send: the page may be closed before an answer comes.
  sending(ticket: ImportTicket): void;
  notApplied(ticket: ImportTicket): void;
  imported(ticket: ImportTicket): void;
  // What was left out before sending, which the server cannot report.
  lost(): readonly ReportEntry[];
}

const FILE_STEPS: ImportSteps = {
  stillOffered: () => true,
  sending: () => undefined,
  notApplied: () => undefined,
  imported: () => undefined,
  // Método says it from its own plan of the file.
  lost: () => [],
};

const AREA_OF: Readonly<Record<V1Section, string>> = {
  route: 'recorrido',
  lab: 'laboratorio',
  campaign: 'campaña',
  systems: 'Sistemas',
};

// ADR 0003, decision 4: the parsers drop what they do not know without saying so.
function lostSections(candidate: V1Candidate, parsers: V1Parsers): ReportEntry[] {
  return V1_SECTIONS.filter((section) => {
    const text = candidate.texts[section];
    if (text === undefined) return false;
    // Parsed twice: a parser may change its input.
    const kept = parsers[section](JSON.parse(text));
    return !isLosslessNormalization(JSON.parse(text), kept);
  }).map((section) => ({ path: AREA_OF[section], reason: 'not_recognized' }));
}

function withLost(report: ImportReport, lost: readonly ReportEntry[]): ImportReport {
  return lost.length === 0 ? report : { ...report, omitted: [...report.omitted, ...lost] };
}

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

  async function afterFailedImport(failure: SyncFailure): Promise<void> {
    if (mayHaveApplied(failure)) {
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
    steps: ImportSteps,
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
    if (!steps.stillOffered()) return NOT_IMPORTED;
    const send = async (sent: ImportBody) => {
      steps.sending(ticket);
      const outcome = await transport.importProgress(sent, userId);
      if (outcome.kind === 'failed' && !mayHaveApplied(outcome.failure)) steps.notApplied(ticket);
      return outcome;
    };
    let outcome = await send(body);
    if (outcome.kind === 'failed' && outcome.failure.kind === 'needs-confirmation') {
      const yes = (await askAgain({ source, summary, stage: 'confirm' })) && steps.stillOffered();
      if (!yes) return NOT_IMPORTED;
      outcome = await send(build({ ...ticket, confirm: true }));
    }
    if (outcome.kind === 'imported') {
      state.setState({ lastImport: withLost(outcome.report, steps.lost()) });
      steps.imported(ticket);
      await dependencies.askForNews();
      return IMPORTED;
    }
    await afterFailedImport(outcome.failure);
    return failureNotice(outcome.failure);
  }

  function storageSteps(candidate: V1Candidate): ImportSteps {
    const { v1, userId } = dependencies.opened();
    return {
      stillOffered: () => !isImportedByOtherAccount(v1.storage, userId),
      sending: (ticket) => markAsImported(v1.storage, userId, ticket.importId),
      notApplied: (ticket) => withdrawImport(v1.storage, ticket.importId),
      imported: (ticket) => {
        const entry = { importId: ticket.importId, importedAt: dependencies.nowIso() };
        archiveV1(v1.storage, v1.keys, userId, entry, candidate);
      },
      lost: () => lostSections(candidate, v1.parsers),
    };
  }

  async function importV1(): Promise<void> {
    const { v1 } = dependencies.opened();
    const candidate = v1.candidate;
    if (candidate === null) return;
    const notice = await dependencies.exclusive(
      'import',
      () =>
        runImport(
          (ticket) => storageImportBody(candidate, v1.keys, v1.parsers, ticket),
          'storage',
          candidate.summary,
          storageSteps(candidate),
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
          FILE_STEPS,
        );
        state.setState({ importNotice: notice });
        return notice;
      },
      () => BUSY,
    );
  }

  return { answerImport, importFile };
}
