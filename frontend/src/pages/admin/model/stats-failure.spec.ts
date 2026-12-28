import { describe, expect, it } from 'vitest';
import type { ApiFailure } from '../../../shared/api/http';
import { NETWORK_MESSAGE, UNEXPECTED_MESSAGE } from '../../../shared/ui/form';
import { FORBIDDEN_HINT } from './react-to-failure';
import { PERIOD_FIELDS, describeStatsFailure, isRejectionOf } from './stats-failure';

const TIMEOUT_MESSAGE = 'Las estadísticas tardaron demasiado. Probá de nuevo en un rato.';

function response(
  status: number,
  code: string,
  message: string,
  retryAfterSeconds: number | null = null,
  fieldErrors: Record<string, string[]> = {},
): ApiFailure {
  return { kind: 'response', status, code, message, fieldErrors, retryAfterSeconds };
}

describe('a failure of the statistics', () => {
  it('adds the wait to a stats timeout, as for a 429', () => {
    const description = describeStatsFailure(
      response(503, 'stats_timeout', TIMEOUT_MESSAGE, 30),
      'No pudimos cargar el resumen.',
    );
    expect(description?.generalMessages).toEqual([
      TIMEOUT_MESSAGE,
      'Podés volver a intentar en 30 segundos.',
    ]);
    expect(description?.retryAfterSeconds).toBe(30);
    const tooFast = describeStatsFailure(
      response(429, 'too_many_requests', 'Demasiados intentos.', 30),
      '',
    );
    expect(tooFast?.generalMessages).toEqual([
      'Demasiados intentos.',
      'Podés volver a intentar en 30 segundos.',
    ]);
  });

  it('leaves the sign-in to the session and explains a lost role and a network failure', () => {
    expect(describeStatsFailure(response(401, 'unauthenticated', 'Iniciá sesión.'), '')).toBeNull();
    const forbidden = describeStatsFailure(
      response(403, 'forbidden', 'No tenés permiso para hacer esto.'),
      '',
    );
    expect(forbidden?.generalMessages).toEqual([
      'No tenés permiso para hacer esto.',
      FORBIDDEN_HINT,
    ]);
    expect(forbidden?.offerReload).toBe(true);
    expect(describeStatsFailure({ kind: 'network' }, '')?.generalMessages).toEqual([
      NETWORK_MESSAGE,
    ]);
  });

  it('offers to reload on a changed account, and explains a server error and a body that is not JSON', () => {
    const changed = describeStatsFailure(
      response(409, 'account_mismatch', 'La sesión cambió de cuenta: recargá la página.'),
      '',
    );
    expect(changed?.offerReload).toBe(true);
    expect(changed?.generalMessages).toEqual(['La sesión cambió de cuenta: recargá la página.']);
    expect(
      describeStatsFailure(
        response(500, 'server_error', 'Algo salió mal de nuestro lado. Probá de nuevo en un rato.'),
        '',
      )?.generalMessages,
    ).toEqual(['Algo salió mal de nuestro lado. Probá de nuevo en un rato.']);
    expect(describeStatsFailure({ kind: 'unexpected', status: 502 }, '')?.generalMessages).toEqual([
      UNEXPECTED_MESSAGE,
    ]);
    expect(
      describeStatsFailure(response(403, 'account_disabled', 'Tu cuenta está deshabilitada.'), ''),
    ).toBeNull();
  });

  it('tells a rejected period apart from any other 422', () => {
    const period = response(422, 'validation_failed', 'Hay datos que corregir.', null, {
      to: ['El período puede tener hasta 366 días.'],
    });
    const catalog = response(422, 'validation_failed', 'Hay datos que corregir.', null, {
      catalog: ['El catálogo no existe.'],
    });
    expect(isRejectionOf(period, PERIOD_FIELDS)).toBe(true);
    expect(isRejectionOf(catalog, PERIOD_FIELDS)).toBe(false);
    expect(isRejectionOf(response(503, 'stats_timeout', TIMEOUT_MESSAGE, 30), PERIOD_FIELDS)).toBe(
      false,
    );
  });
});
