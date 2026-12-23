import type { ApiClient, ApiFailure, ApiResult } from '../../../shared/api/http';
import { readXsrfToken } from '../../../shared/api/http';
import { isPlainObject } from '../../../shared/lib/is-plain-object';
import type { Operation } from '../model/operations';
import {
  readPhoto,
  readSyncResponse,
  type ProgressPhoto,
  type SyncResponse,
} from '../model/server-rows';
import type { ImportReport } from '../model/types';
import { IMPORT_TIMEOUT_MS, REQUEST_TIMEOUT_MS } from '../model/sync-limits';
import type { ImportBody } from '../model/v1-import';

export interface ProgressResponse {
  readonly status: number;
  readonly headers: { get(name: string): string | null };
  text(): Promise<string>;
}

export type ProgressFetch = (input: string, init: RequestInit) => Promise<ProgressResponse>;

export interface SyncEnvelope {
  readonly epoch: number;
  readonly sentAt: string;
  readonly knownRevision: number;
  readonly knownContentVersion: string | null;
  readonly format: 2;
  readonly operations: readonly Operation[];
}

export type SyncFailure =
  | { readonly kind: 'offline' }
  | { readonly kind: 'signed-out' }
  | { readonly kind: 'account-mismatch' }
  | { readonly kind: 'epoch-mismatch' }
  | { readonly kind: 'outdated' }
  | { readonly kind: 'disabled' }
  | { readonly kind: 'needs-confirmation' }
  | { readonly kind: 'too-large' }
  | {
      readonly kind: 'refused';
      readonly message: string;
      readonly retryAfterSeconds: number | null;
    }
  | { readonly kind: 'error'; readonly retryAfterSeconds: number | null };

export type ReadOutcome =
  | {
      readonly kind: 'photo';
      readonly photo: ProgressPhoto;
      readonly etag: string | null;
    }
  | { readonly kind: 'not-modified' }
  | { readonly kind: 'failed'; readonly failure: SyncFailure };

export type SendOutcome =
  | { readonly kind: 'answered'; readonly response: SyncResponse }
  | { readonly kind: 'failed'; readonly failure: SyncFailure };

export type ImportOutcome =
  | {
      readonly kind: 'imported';
      readonly report: ImportReport;
      readonly replayed: boolean;
    }
  | { readonly kind: 'failed'; readonly failure: SyncFailure };

export interface SyncTransport {
  readProgress(etag: string | null, signal: AbortSignal): Promise<ReadOutcome>;
  sendBatch(envelope: SyncEnvelope, userId: number): Promise<SendOutcome>;
  sendOnUnload(envelope: SyncEnvelope, userId: number): void;
  importProgress(body: ImportBody, userId: number): Promise<ImportOutcome>;
}

export interface SyncTransportOptions {
  readonly client: ApiClient;
  readonly fetch: ProgressFetch;
  readCookies(): string;
}

const NOT_MODIFIED = 304;
const UNAUTHORIZED = 401;
const TOO_LARGE = 413;
const UNPROCESSABLE = 422;
const TOO_MANY = 429;

const CODES: Readonly<Record<string, SyncFailure>> = {
  account_mismatch: { kind: 'account-mismatch' },
  epoch_mismatch: { kind: 'epoch-mismatch' },
  client_outdated: { kind: 'outdated' },
  account_disabled: { kind: 'disabled' },
  import_needs_confirmation: { kind: 'needs-confirmation' },
};

function failureOfResponse(failure: Extract<ApiFailure, { kind: 'response' }>): SyncFailure {
  if (failure.status === UNAUTHORIZED) return { kind: 'signed-out' };
  const known = CODES[failure.code];
  if (known !== undefined) return known;
  if (failure.status === UNPROCESSABLE || failure.status === TOO_MANY) {
    return {
      kind: 'refused',
      message: failure.message,
      retryAfterSeconds: failure.retryAfterSeconds,
    };
  }
  return { kind: 'error', retryAfterSeconds: failure.retryAfterSeconds };
}

export function failureOfApi(failure: ApiFailure): SyncFailure {
  switch (failure.kind) {
    case 'network':
      return { kind: 'offline' };
    case 'signed-out':
      return { kind: 'signed-out' };
    case 'account-changed':
      return { kind: 'account-mismatch' };
    case 'unexpected':
      return failure.status === TOO_LARGE
        ? { kind: 'too-large' }
        : { kind: 'error', retryAfterSeconds: null };
    case 'response':
      return failureOfResponse(failure);
  }
}

function retryAfterOf(response: ProgressResponse): number | null {
  const value = response.headers.get('Retry-After')?.trim() ?? '';
  return /^\d+$/.test(value) ? Number(value) : null;
}

function jsonOf(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

// What ApiClient reads from a refused request, for the read that goes around it.
function refusalOf(response: ProgressResponse, body: unknown): ApiFailure {
  if (!isPlainObject(body) || typeof body.message !== 'string' || typeof body.code !== 'string') {
    return { kind: 'unexpected', status: response.status };
  }
  return {
    kind: 'response',
    status: response.status,
    code: body.code,
    message: body.message,
    fieldErrors: {},
    retryAfterSeconds: retryAfterOf(response),
  };
}

async function readOutcomeOf(response: ProgressResponse): Promise<ReadOutcome> {
  if (response.status === NOT_MODIFIED) return { kind: 'not-modified' };
  const body = jsonOf(await response.text());
  if (response.status !== 200) {
    return { kind: 'failed', failure: failureOfApi(refusalOf(response, body)) };
  }
  const photo = readPhoto(body);
  if (photo === null) {
    return { kind: 'failed', failure: { kind: 'error', retryAfterSeconds: null } };
  }
  return { kind: 'photo', photo, etag: response.headers.get('ETag') };
}

function reportOf(body: unknown): ImportReport | null {
  if (!isPlainObject(body) || !isPlainObject(body.report)) return null;
  const { written, omitted, replaced, conflicts } = body.report;
  if (
    !isPlainObject(written) ||
    !Array.isArray(omitted) ||
    !Array.isArray(replaced) ||
    !Array.isArray(conflicts)
  ) {
    return null;
  }
  return body.report as unknown as ImportReport;
}

// ApiClient sets no limit, and the engine waits for one request before making the next. The signal
// aborts after the limit or with the caller's one. Not AbortSignal.any: older Safari lacks it.
async function withinTimeLimit<T>(
  limitMs: number,
  run: (signal: AbortSignal) => Promise<T>,
  caller?: AbortSignal,
): Promise<T> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (caller?.aborted === true) abort();
  caller?.addEventListener('abort', abort);
  const timer = setTimeout(abort, limitMs);
  try {
    return await run(controller.signal);
  } finally {
    clearTimeout(timer);
    caller?.removeEventListener('abort', abort);
  }
}

export function createSyncTransport({
  client,
  fetch,
  readCookies,
}: SyncTransportOptions): SyncTransport {
  async function readProgress(etag: string | null, caller: AbortSignal): Promise<ReadOutcome> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (etag !== null) headers['If-None-Match'] = etag;
    try {
      return await withinTimeLimit(
        REQUEST_TIMEOUT_MS,
        async (signal) => {
          const response = await fetch('/api/progress', {
            method: 'GET',
            credentials: 'same-origin',
            headers,
            signal,
          });
          return readOutcomeOf(response);
        },
        caller,
      );
    } catch {
      return { kind: 'failed', failure: { kind: 'offline' } };
    }
  }

  function sendWithin(
    limitMs: number,
    path: string,
    body: unknown,
    userId: number,
  ): Promise<ApiResult> {
    return withinTimeLimit(limitMs, async (signal) => {
      const answered = await client.send('POST', path, body, { asUser: userId, signal });
      // Out of time, ApiClient may still report the 419 it was recovering from.
      if (!answered.ok && signal.aborted) return { ok: false, failure: { kind: 'network' } };
      return answered;
    });
  }

  async function sendBatch(envelope: SyncEnvelope, userId: number): Promise<SendOutcome> {
    const result = await sendWithin(REQUEST_TIMEOUT_MS, '/api/sync', envelope, userId);
    if (!result.ok) return { kind: 'failed', failure: failureOfApi(result.failure) };
    const response = readSyncResponse(result.body);
    if (response === null)
      return {
        kind: 'failed',
        failure: { kind: 'error', retryAfterSeconds: null },
      };
    return { kind: 'answered', response };
  }

  function sendOnUnload(envelope: SyncEnvelope, userId: number): void {
    void fetch('/api/sync', {
      method: 'POST',
      credentials: 'same-origin',
      keepalive: true,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-XSRF-TOKEN': readXsrfToken(readCookies()),
        'X-Taller-User': String(userId),
      },
      body: JSON.stringify(envelope),
    }).catch(() => undefined);
  }

  async function importProgress(body: ImportBody, userId: number): Promise<ImportOutcome> {
    const result = await sendWithin(IMPORT_TIMEOUT_MS, '/api/progress/import', body, userId);
    if (!result.ok) return { kind: 'failed', failure: failureOfApi(result.failure) };
    const report = reportOf(result.body);
    if (report === null)
      return {
        kind: 'failed',
        failure: { kind: 'error', retryAfterSeconds: null },
      };
    return { kind: 'imported', report, replayed: result.status === 200 };
  }

  return { readProgress, sendBatch, sendOnUnload, importProgress };
}
