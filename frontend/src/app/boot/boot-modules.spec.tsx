import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

function watchStorage() {
  const read = vi.spyOn(Storage.prototype, 'getItem');
  const written = vi.spyOn(Storage.prototype, 'setItem');
  return { read, written };
}

describe('the boot modules', () => {
  beforeEach(() => vi.resetModules());

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('evaluating the boot modules touches no storage, adds no listener and starts no timer', async () => {
    vi.useFakeTimers();
    const windowListeners = vi.spyOn(window, 'addEventListener');
    const documentListeners = vi.spyOn(document, 'addEventListener');
    const { read, written } = watchStorage();

    await import('./start-taller');

    expect(windowListeners.mock.calls.map(([type]) => type)).toEqual([]);
    expect(documentListeners.mock.calls.map(([type]) => type)).toEqual([]);
    expect(read).not.toHaveBeenCalled();
    expect(written).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('the root drawn before the stages shows the menu and touches no storage', async () => {
    const { default: AppRoot } = await import('../root/AppRoot');
    const { read, written } = watchStorage();
    const container = document.body.appendChild(document.createElement('div'));
    const root = createRoot(container);

    // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- as startTaller draws it
    flushSync(() => root.render(<AppRoot />));

    expect(container.querySelector('nav a')).toHaveTextContent('Mi recorrido');
    expect(container.querySelectorAll('.nav-count')).toHaveLength(0);
    expect(container.querySelector('#main')).toBeEmptyDOMElement();
    expect(read).not.toHaveBeenCalled();
    expect(written).not.toHaveBeenCalled();
    root.unmount();
  });
});
