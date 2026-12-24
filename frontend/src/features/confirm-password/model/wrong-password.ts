import type { ApiFailure } from '../../../shared/api/http';

export const WRONG_PASSWORD = 'La contraseña no es correcta.';

export const isWrongPassword: (failure: ApiFailure) => boolean = () => {
  throw new Error('not implemented');
};
