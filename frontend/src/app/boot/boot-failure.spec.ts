// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { showBootFailure, type BootFailureOptions } from './boot-failure';

function setup() {
  const events: string[] = [];
  const options = {
    forgetContentCopy: vi.fn(async () => {
      await Promise.resolve();
      events.push('forgot the copy');
    }),
    reloadDocument: vi.fn<BootFailureOptions['reloadDocument']>(),
  };
  return { events, options };
}

describe('the boot failure', () => {
  beforeEach(() => {
    document.body.innerHTML = '<main id="main" tabindex="-1"></main>';
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('forgets the copy before it says it could not open and offers to reload', async () => {
    const { events, options } = setup();
    const shown = showBootFailure(options);
    expect(document.getElementById('main')?.innerHTML).toBe('');
    await shown;
    expect(events).toEqual(['forgot the copy']);
    expect(document.querySelector('#main h2')?.textContent).toBe('No se pudo abrir el taller');
    expect(document.querySelector('#main [role="alert"]')?.textContent).toBe(
      'Tu progreso sigue guardado en este navegador. Recargá la página y, si sigue igual, avisale a quien administra el taller.',
    );
    const button = document.activeElement as HTMLButtonElement;
    expect(button.textContent).toBe('Recargar');
    button.click();
    expect(options.reloadDocument).toHaveBeenCalledOnce();
  });
});
