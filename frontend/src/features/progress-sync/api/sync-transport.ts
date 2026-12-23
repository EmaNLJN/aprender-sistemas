import type { Operation } from '../model/operations';
import type { ProgressPhoto, SyncResponse } from '../model/server-rows';
import type { ImportReport } from '../model/types';
import type { ImportBody } from '../model/v1-import';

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
