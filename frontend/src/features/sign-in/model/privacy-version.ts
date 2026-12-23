import type { ApiFailure } from '../../../shared/api/http';

export const VERSION_CHANGED =
  'El aviso de privacidad cambió: recargá la página para leer el vigente.';

export function versionChanged(failure: ApiFailure): boolean {
  return (
    failure.kind === 'response' && failure.status === 422 && 'privacyVersion' in failure.fieldErrors
  );
}
