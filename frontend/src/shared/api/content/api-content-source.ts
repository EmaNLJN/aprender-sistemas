import { isPlainObject } from '../../lib/is-plain-object';
import { retryDelayMs, wait } from '../../lib/wait';
import {
  readingOf,
  isOfOtherFormat,
  usableCopy,
  type ContentCopy,
  type ContentCopyStore,
  type CopiedPortion,
} from './content-copy';
import {
  ContentLoadError,
  type ContentFailureKind,
  type ContentReading,
  type ContentRequest,
  type ContentSource,
  type ServedPortion,
} from './content-source';
import { PORTION_RESOURCES } from './portion-resources';
import { findPortionProblem, type PortionName } from './portions';

export type SessionRead =
  | { readonly kind: 'ready'; readonly contentVersion: string | null }
  | { readonly kind: 'unreachable'; readonly failure: 'network' | 'timeout' | 'status' };

export interface ContentResponse {
  readonly status: number;
  readonly headers: { get(name: string): string | null };
  text(): Promise<string>;
}

export type ContentFetch = (input: string, init: RequestInit) => Promise<ContentResponse>;

export interface ApiContentSourceOptions {
  readonly fetch: ContentFetch;
  readonly readSession: (request: ContentRequest) => Promise<SessionRead>;
  readonly requestAccess: () => Promise<void>;
  readonly copies: ContentCopyStore;
  readonly mayUseCopy: () => boolean;
  readonly remainingMs: () => number;
  readonly now: () => Date;
}

type PortionAnswer =
  | { readonly kind: 'portion'; readonly portion: ServedPortion }
  | { readonly kind: 'unauthorized' }
  | { readonly kind: 'forbidden' }
  | { readonly kind: 'failed'; readonly failure: ContentFailureKind };

type Problem = Exclude<PortionAnswer, { kind: 'portion' }>;

type RoundOutcome =
  | { readonly kind: 'complete'; readonly portions: readonly ServedPortion[] }
  | { readonly kind: 'version-changed' }
  | Problem;

interface StoredState {
  readonly copy: ContentCopy | null;
  readonly mark: string | null;
}

interface AttemptState {
  rounds: number;
  signedInAgain: boolean;
}

export const MAX_ROUNDS = 3;
const OK = 200;
const NOT_MODIFIED = 304;
const UNAUTHORIZED = 401;
const FORBIDDEN = 403;
const WAIT_STATUSES = new Set([429, 503]);
const PROBLEM_ORDER = ['unauthorized', 'forbidden', 'failed'] as const;

function failed(failure: ContentFailureKind): PortionAnswer {
  return { kind: 'failed', failure };
}

function requestFor(copied: CopiedPortion | undefined, signal: AbortSignal): RequestInit {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (copied !== undefined) headers['If-None-Match'] = copied.etag;
  // WebKit keeps the old Content-Version when its own cache revalidates with a 304.
  return { method: 'GET', credentials: 'same-origin', cache: 'no-store', headers, signal };
}

function retryAfterMs(response: ContentResponse): number | null {
  if (!WAIT_STATUSES.has(response.status)) return null;
  const value = response.headers.get('Retry-After')?.trim() ?? '';
  return /^\d+$/.test(value) ? retryDelayMs(Number(value)) : null;
}

function notModifiedAnswer(
  name: PortionName,
  version: string | null,
  copied: CopiedPortion | undefined,
): PortionAnswer {
  if (copied === undefined) return failed('status');
  if (version === null) return failed('body');
  return { kind: 'portion', portion: { name, version, etag: copied.etag, data: copied.data } };
}

async function servedAnswer(
  name: PortionName,
  response: ContentResponse,
  version: string | null,
  signal: AbortSignal,
): Promise<PortionAnswer> {
  let data: unknown;
  try {
    data = JSON.parse(await response.text());
  } catch {
    return failed(signal.aborted ? 'timeout' : 'body');
  }
  const etag = response.headers.get('ETag');
  if (version === null || etag === null) return failed('body');
  if (findPortionProblem(name, data) !== null) return failed('shape');
  return { kind: 'portion', portion: { name, version, etag, data } };
}

async function answerOf(
  name: PortionName,
  response: ContentResponse,
  copied: CopiedPortion | undefined,
  signal: AbortSignal,
): Promise<PortionAnswer> {
  if (response.status === UNAUTHORIZED) return { kind: 'unauthorized' };
  if (response.status === FORBIDDEN) return { kind: 'forbidden' };
  const version = response.headers.get('Content-Version');
  if (response.status === NOT_MODIFIED) return notModifiedAnswer(name, version, copied);
  if (response.status !== OK) return failed('status');
  return servedAnswer(name, response, version, signal);
}

function firstProblem(answers: readonly PortionAnswer[]): Problem | null {
  for (const kind of PROBLEM_ORDER) {
    const answer = answers.find((item) => item.kind === kind);
    if (answer !== undefined && answer.kind !== 'portion') return answer;
  }
  return null;
}

export function createApiContentSource(options: ApiContentSourceOptions): ContentSource {
  const stamp = (): string => options.now().toISOString();
  // Only ever sent as validators: a slow network gets further with each attempt.
  const received = new Map<PortionName, CopiedPortion>();

  async function fetchPortion(
    name: PortionName,
    stored: CopiedPortion | undefined,
    signal: AbortSignal,
  ): Promise<PortionAnswer> {
    const copied = received.get(name) ?? stored;
    for (;;) {
      let response: ContentResponse;
      try {
        response = await options.fetch(PORTION_RESOURCES[name], requestFor(copied, signal));
      } catch {
        return failed(signal.aborted ? 'timeout' : 'network');
      }
      const waitMs = retryAfterMs(response);
      if (waitMs === null) {
        const answer = await answerOf(name, response, copied, signal);
        if (answer.kind === 'portion') received.set(name, answer.portion);
        return answer;
      }
      if (waitMs > options.remainingMs()) return failed('status');
      await wait(waitMs, signal);
      if (signal.aborted) return failed('timeout');
    }
  }

  // A 401 or a 403 settles the round: the portions still in flight are aborted, not waited for.
  async function fetchAnswers(
    names: readonly PortionName[],
    copy: ContentCopy | null,
    signal: AbortSignal,
  ): Promise<readonly PortionAnswer[]> {
    const round = new AbortController();
    const abortRound = (): void => round.abort();
    if (signal.aborted) abortRound();
    signal.addEventListener('abort', abortRound);
    const answers = await Promise.all(
      names.map(async (name) => {
        const answer = await fetchPortion(name, copy?.portions[name], round.signal);
        if (answer.kind === 'unauthorized' || answer.kind === 'forbidden') abortRound();
        return answer;
      }),
    );
    signal.removeEventListener('abort', abortRound);
    return answers;
  }

  async function fetchRound(
    names: readonly PortionName[],
    version: string,
    copy: ContentCopy | null,
    signal: AbortSignal,
  ): Promise<RoundOutcome> {
    const answers = await fetchAnswers(names, copy, signal);
    const problem = firstProblem(answers);
    if (problem !== null) return problem;
    const portions = answers.flatMap((answer) =>
      answer.kind === 'portion' ? [answer.portion] : [],
    );
    if (portions.some((portion) => portion.version !== version)) return { kind: 'version-changed' };
    return { kind: 'complete', portions };
  }

  let replacedOtherFormat = false;

  async function readStoredCopy(): Promise<StoredState> {
    const { record, mark } = await options.copies.read();
    if (record === null) return { copy: null, mark };
    if (isOfOtherFormat(record)) replacedOtherFormat = true;
    const copy = usableCopy(record);
    if (copy === null) return { copy, mark: await options.copies.clear() };
    return { copy, mark };
  }

  // Clears the old copy and says which mark the new one is written with. A clear made elsewhere
  // since the round began keeps the stale mark, so nothing is saved (FR-021), unless what that tab
  // left is this very version.
  async function replaceStoredCopy(
    version: string,
    roundMark: string | null,
  ): Promise<string | null> {
    const { record, mark } = await options.copies.read();
    const sameVersionSaved = isPlainObject(record) && record.version === version;
    const clearedMark = await options.copies.clear();
    return mark === roundMark || sameVersionSaved ? clearedMark : roundMark;
  }

  function fallBack(stored: StoredState, failure: ContentFailureKind): ContentReading {
    if (stored.copy === null || !options.mayUseCopy()) throw new ContentLoadError(failure);
    return readingOf(stored.copy, 'offline-copy', stored.copy.confirmedAt, stored.mark);
  }

  async function settleRound(
    round: RoundOutcome,
    version: string,
    stored: StoredState,
    state: AttemptState,
  ): Promise<ContentReading | null> {
    switch (round.kind) {
      case 'complete': {
        const copyMark = await replaceStoredCopy(version, stored.mark);
        const { portions } = round;
        const confirmedAt = stamp();
        return { version, origin: 'server', confirmedAt, portions, copyMark, replacedOtherFormat };
      }
      case 'unauthorized':
        if (state.signedInAgain) throw new ContentLoadError('status', '401');
        state.signedInAgain = true;
        await options.requestAccess();
        return null;
      case 'forbidden':
        throw new ContentLoadError('access', '403');
      case 'failed':
        return fallBack(stored, round.failure);
      case 'version-changed':
        state.rounds += 1;
        return state.rounds < MAX_ROUNDS ? null : fallBack(stored, 'version');
    }
  }

  return {
    async read(names, { signal }) {
      // Read before the session, so whatever that read forgets changes the mark.
      let pending = readStoredCopy();
      const state: AttemptState = { rounds: 0, signedInAgain: false };
      for (;;) {
        const session = await options.readSession({ signal });
        const stored = await pending;
        const { copy, mark } = stored;
        if (session.kind === 'unreachable') return fallBack(stored, session.failure);
        if (session.contentVersion === null) return fallBack(stored, 'status');
        if (copy?.version === session.contentVersion)
          return readingOf(copy, 'confirmed-copy', stamp(), mark);
        const round = await fetchRound(names, session.contentVersion, copy, signal);
        const reading = await settleRound(round, session.contentVersion, stored, state);
        if (reading !== null) return reading;
        // Read again: the session that follows may have forgotten it (FR-021).
        pending = readStoredCopy();
      }
    },
  };
}
