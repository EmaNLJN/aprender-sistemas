import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeProgressSync } from '../../pages/account/ui/progress-sync.fixture';

const OFFLINE =
  'Sin conexión con el taller. Tus cambios quedan en este navegador y se envían cuando vuelva.';

// Every test is another document: the engine, the marks and the adapter start over.
async function openDocument() {
  vi.resetModules();
  const { shareProgressSync } = await import('../../features/progress-sync');
  const { chosenExit, noteDeparture } = await import('../../shared/lib/reload-document');
  const { watchSync } = await import('./watch-sync');
  return { shareProgressSync, chosenExit, noteDeparture, watchSync, notify: vi.fn() };
}

function closingAsks(): boolean {
  const event = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

beforeEach(() => document.body.replaceChildren());

describe('watchSync', () => {
  it('does nothing without a running engine', async () => {
    const { watchSync, notify } = await openDocument();
    watchSync(notify);
    expect(closingAsks()).toBe(false);
    expect(notify).not.toHaveBeenCalled();
  });

  it('gives the notices and the question on closing to the shell', async () => {
    const { shareProgressSync, watchSync, noteDeparture, notify } = await openDocument();
    const { sync, store } = fakeProgressSync();
    shareProgressSync(sync);
    watchSync(notify);

    store.setState({ status: 'offline' });
    expect(notify.mock.calls).toEqual([[OFFLINE]]);
    store.setState({ mode: 'blocked', lostOnUnload: 2 });
    store.setState({ unsentCount: 2 });
    expect(closingAsks()).toBe(true);
    store.setState({ status: 'pending' });
    noteDeparture('?#laboratorio');
    expect(closingAsks()).toBe(false);
  });

  it('counts the links of the workshop as chosen exits', async () => {
    const { shareProgressSync, watchSync, chosenExit, notify } = await openDocument();
    shareProgressSync(fakeProgressSync().sync);
    watchSync(notify);
    const link = document.createElement('a');
    link.href = '?#laboratorio';
    document.body.append(link);
    const stayHere = (event: Event): void => event.preventDefault();
    window.addEventListener('click', stayHere);
    link.click();
    window.removeEventListener('click', stayHere);
    expect(chosenExit()).toBe('link');
  });
});
