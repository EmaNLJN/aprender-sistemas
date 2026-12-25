import { describe, expect, it } from 'vitest';
import { accountLine } from './account-line';

describe('the line of the account', () => {
  it.each([
    ['synced', 'Sincronizado con tu cuenta', 'synced'],
    ['pending', 'Enviando a tu cuenta…', 'pending'],
    ['offline', 'Sin conexión con el taller', 'problem'],
    ['error', 'No pudimos sincronizar', 'problem'],
    ['signed-out', 'Sesión vencida', 'problem'],
    ['outdated', 'Pestaña vieja', 'problem'],
  ] as const)('draws %s literally', (status, text, family) => {
    expect(accountLine(status)).toEqual({ text, family });
  });

  it('draws nothing before the first report', () => {
    expect(accountLine(null)).toBeNull();
  });
});
