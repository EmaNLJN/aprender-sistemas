import { act, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createStore } from 'zustand/vanilla';
import type { ProgressSync, ProgressSyncState, SyncStatus } from '../model/types';
import AccountStatusLine from './AccountStatusLine';
import { syncStateFactory } from './sync-state.factory';

function renderLine(status: SyncStatus | null) {
  const store = createStore<ProgressSyncState>(() => syncStateFactory.build({ status }));
  const { container } = render(<AccountStatusLine sync={{ state: store } as ProgressSync} />);
  const dot = () => container.querySelector('.status-dot')!;
  return { container, store, dot };
}

describe('the line of the account in the foot of the workshop', () => {
  it.each([
    ['synced', 'Sincronizado con tu cuenta', 'synced'],
    ['pending', 'Enviando a tu cuenta…', 'pending'],
    ['offline', 'Sin conexión con el taller', 'problem'],
    ['error', 'No pudimos sincronizar', 'problem'],
    ['signed-out', 'Sesión vencida', 'problem'],
    ['outdated', 'Pestaña vieja', 'problem'],
  ] as const)('says «%s», with the dot of its family', (status, text, family) => {
    const { container, dot } = renderLine(status);

    expect(container).toHaveTextContent(text);
    expect(dot()).toHaveClass(`account-status-dot--${family}`);
    expect(dot()).toHaveAttribute('aria-hidden', 'true');
  });

  it('is not a live region', () => {
    const { container } = renderLine('offline');

    expect(screen.queryByRole('status')).toBeNull();
    expect(container.querySelector('[aria-live]')).toBeNull();
  });

  it('is not there before the engine says anything, and follows it', () => {
    const { container, store } = renderLine(null);
    expect(container).toBeEmptyDOMElement();

    act(() => store.setState({ status: 'synced' }));

    expect(container).toHaveTextContent('Sincronizado con tu cuenta');
  });
});
