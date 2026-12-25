import { describe, expect, it } from 'vitest';
import { accountLine } from './account-line';

describe('the line of the account', () => {
  it.each([
    ['synced', 'Sincronizado con tu cuenta'],
    ['pending', 'Enviando a tu cuenta…'],
    ['offline', 'Sin conexión con el taller'],
    ['error', 'No pudimos sincronizar'],
    ['signed-out', 'Sesión vencida'],
    ['outdated', 'Pestaña vieja'],
  ] as const)('draws %s literally', (status, text) => {
    expect(accountLine(status)).toBe(text);
  });

  it('draws nothing before the first report', () => {
    expect(accountLine(null)).toBeNull();
  });
});
