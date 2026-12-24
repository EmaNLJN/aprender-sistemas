import type { ApiFailure } from '../../../shared/api/http';

export const WRONG_PASSWORD = 'La contraseña no es correcta.';

const AUTH_FAILED = 'auth_failed';

export function isWrongPassword(failure: ApiFailure): boolean {
  return failure.kind === 'response' && failure.code === AUTH_FAILED;
}
