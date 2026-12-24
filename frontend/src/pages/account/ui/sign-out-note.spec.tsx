import { act, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ProgressSyncContext, type StorageMode } from '../../../features/progress-sync';
import { ApiClientContext, createApiClient } from '../../../shared/api/http';
import { createFakeFetch } from '../../../shared/api/http/fake-fetch';
import { fakeProgressSync } from './progress-sync.fixture';
import SignOutFlow from './SignOutFlow';
import SignOutSection from './SignOutSection';

const SAVED =
  'Al salir, enviamos tus cambios a tu cuenta y borramos de este navegador lo que guardó.';
const UNSAVED =
  'Al salir, enviamos tus cambios a tu cuenta. En este navegador no queda nada guardado.';

function renderSection(mode: StorageMode) {
  const { sync, store } = fakeProgressSync({ mode });
  const client = createApiClient({ fetch: createFakeFetch([]).fetch, readCookies: () => '' });
  render(
    <ApiClientContext value={client}>
      <ProgressSyncContext value={sync}>
        <SignOutFlow
          userId={41}
          reloadDocument={vi.fn()}
          onFailed={vi.fn()}
          focusWithoutButton={vi.fn()}
        >
          <SignOutSection />
        </SignOutFlow>
      </ProgressSyncContext>
    </ApiClientContext>,
  );
  return store;
}

describe('the note of «Salir» (F13 FR-034)', () => {
  it.each([
    ['browser', SAVED],
    ['shared', UNSAVED],
    ['blocked', UNSAVED],
  ] as const)('with the progress in %s mode says what leaving does', (mode, note) => {
    renderSection(mode);

    expect(screen.getByText(note)).toBeInTheDocument();
  });

  it('changes when the account chooses the shared computer', () => {
    const store = renderSection('browser');

    act(() => store.setState({ mode: 'shared' }));

    expect(screen.getByText(UNSAVED)).toBeInTheDocument();
  });
});
