import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { copyNoticeText, showCopyNotice } from './copy-notice';

const NOTICE =
  'No se pudo traer el contenido del servidor del taller. Estás usando la copia que guardó este navegador, que estaba al día el 7 de octubre de 2026. Tu progreso sigue guardado en este navegador. Recargá la página más tarde para traer el contenido al día.';

function hostStub() {
  const attributes = new Map<string, string>();
  return {
    attributes,
    innerHTML: '',
    focused: false,
    setAttribute(name: string, value: string) {
      attributes.set(name, value);
    },
    focus() {
      this.focused = true;
    },
  };
}

describe('the notice without the server', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('requestAnimationFrame', (callback: () => void) => setTimeout(callback, 16));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('says where the content comes from and the day the server last confirmed it (FR-025)', () => {
    expect(copyNoticeText('2026-10-07T18:00:00.000Z', 'America/Argentina/Buenos_Aires')).toBe(
      NOTICE,
    );
  });

  it('becomes a status region first and writes the text on the next frame, without taking the focus', async () => {
    const host = hostStub();
    vi.stubGlobal('document', {
      getElementById: (id: string) => (id === 'content-copy-notice' ? host : null),
    });
    showCopyNotice('2026-10-07T18:00:00.000Z');
    expect(host.attributes.get('role')).toBe('status');
    expect(host.innerHTML).toBe('');
    await vi.advanceTimersByTimeAsync(16);
    expect(host.innerHTML).toMatch(/^<p>No se pudo traer el contenido del servidor del taller\./);
    expect(host.innerHTML).not.toContain('style=');
    expect(host.focused).toBe(false);
  });

  it('does nothing without its element', () => {
    vi.stubGlobal('document', { getElementById: () => null });
    expect(() => showCopyNotice('2026-10-07T18:00:00.000Z')).not.toThrow();
  });
});
