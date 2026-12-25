import { afterEach, describe, expect, it, vi } from 'vitest';
import { chosenExit } from '../../../shared/lib/reload-document';
import { navigateTo, preformatted } from './browser';

describe('preformatted', () => {
  it('drops one leading line feed, as the HTML parser does after <pre>', () => {
    expect(preformatted('\nsalida')).toBe('salida');
    expect(preformatted('\n\nsalida')).toBe('\nsalida');
  });

  it('leaves any other text as is', () => {
    expect(preformatted('error\n')).toBe('error\n');
  });
});

describe('navigateTo', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('goes to another document of the workshop as a chosen exit', () => {
    const location = { href: 'http://taller.test/#laboratorio' };
    vi.stubGlobal('location', location);
    const sessionStorage = { getItem: () => null };
    vi.stubGlobal('window', { location, sessionStorage, addEventListener: () => undefined });
    navigateTo('?mundo=rust-world-1#campana');
    expect(chosenExit()).toBe('link');
    expect(location.href).toBe('?mundo=rust-world-1#campana');
  });
});
