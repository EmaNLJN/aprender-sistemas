import { afterEach, describe, expect, it, vi } from 'vitest';
import { SESSION_LOADING_MARKUP, createSessionView } from './session-view';

function hostStub() {
  return { innerHTML: '<p>antes</p>' };
}

describe('the session view', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('says it is connecting, as a status', () => {
    expect(SESSION_LOADING_MARKUP).toContain('Conectando con el taller…');
    expect(SESSION_LOADING_MARKUP).toContain('role="status"');
    expect(SESSION_LOADING_MARKUP).not.toContain('Reintentar');
  });

  it('draws the wait in #session-status and leaves nothing behind when it clears', () => {
    const host = hostStub();
    vi.stubGlobal('document', {
      getElementById: (id: string) => (id === 'session-status' ? host : null),
    });
    const view = createSessionView();
    view.showLoading();
    expect(host.innerHTML).toBe(SESSION_LOADING_MARKUP);
    view.clear();
    expect(host.innerHTML).toBe('');
  });

  it('does nothing without its element', () => {
    vi.stubGlobal('document', { getElementById: () => null });
    expect(() => createSessionView().showLoading()).not.toThrow();
  });
});
