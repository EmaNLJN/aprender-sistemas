import { isPlainObject } from '../../lib/is-plain-object';
import type { ApiFailure, FieldErrors } from './api-failure';

interface RefusedResponse {
  readonly status: number;
  readonly headers: Pick<Headers, 'get'>;
}

function fieldErrorsOf(value: unknown): FieldErrors {
  if (!isPlainObject(value)) return {};
  const errors: Record<string, string[]> = {};
  for (const [field, messages] of Object.entries(value)) {
    if (!Array.isArray(messages)) continue;
    errors[field] = messages.filter((message): message is string => typeof message === 'string');
  }
  return errors;
}

function retryAfterOf(headers: RefusedResponse['headers']): number | null {
  const value = headers.get('Retry-After')?.trim() ?? '';
  return /^\d+$/.test(value) ? Number(value) : null;
}

export function readFailure(response: RefusedResponse, body: unknown): ApiFailure {
  if (!isPlainObject(body) || typeof body.message !== 'string' || typeof body.code !== 'string') {
    return { kind: 'unexpected', status: response.status };
  }
  return {
    kind: 'response',
    status: response.status,
    code: body.code,
    message: body.message,
    fieldErrors: fieldErrorsOf(body.errors),
    retryAfterSeconds: retryAfterOf(response.headers),
    ...(typeof body.quota === 'string' ? { quota: body.quota } : {}),
  };
}
