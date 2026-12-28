export type FieldErrors = Readonly<Record<string, readonly string[]>>;

export type ApiFailure =
  | {
      readonly kind: 'response';
      readonly status: number;
      readonly code: string;
      readonly message: string;
      readonly fieldErrors: FieldErrors;
      readonly retryAfterSeconds: number | null;
      readonly quota?: string;
    }
  | { readonly kind: 'signed-out' }
  | { readonly kind: 'account-changed'; readonly message: string }
  | { readonly kind: 'network' }
  | { readonly kind: 'unexpected'; readonly status: number };

export type ApiResult =
  | { readonly ok: true; readonly status: number; readonly body: unknown }
  | { readonly ok: false; readonly failure: ApiFailure };

export type ApiDownload =
  | {
      readonly ok: true;
      readonly status: number;
      readonly blob: Blob;
      readonly filename: string | null;
    }
  | { readonly ok: false; readonly failure: ApiFailure };

const SERVER_ERROR = 500;
/** The server says it before it does anything. */
const MAIL_UNAVAILABLE = 'mail_unavailable';

/** Whether the server may have done it even though the answer did not say so. */
export function mayHaveHappened(failure: ApiFailure): boolean {
  if (failure.kind === 'response')
    return failure.status >= SERVER_ERROR && failure.code !== MAIL_UNAVAILABLE;
  return failure.kind === 'network' || failure.kind === 'unexpected';
}
