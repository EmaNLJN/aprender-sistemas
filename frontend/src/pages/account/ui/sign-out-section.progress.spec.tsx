import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SignOutProgressContext, type SignOutProgress } from '../../../features/sign-in';
import { ApiClientContext, createApiClient } from '../../../shared/api/http';
import SignOutFlow from './SignOutFlow';
import SignOutSection from './SignOutSection';

describe('«Salir» in «Tu cuenta» with the progress of the account', () => {
  it('sends the queue, signs out and then lets the engine clear what was sent', async () => {
    const events: string[] = [];
    const client = createApiClient({
      fetch: async (path) => {
        events.push(path);
        return new Response(null, { status: 204 });
      },
      readCookies: () => 'XSRF-TOKEN=abc',
    });
    const progress: SignOutProgress = {
      flushNow: async () => {
        events.push('flush');
        return { kind: 'sent' };
      },
      afterSignOut: (choice) => events.push(`after ${choice}`),
      forgetAccount: () => undefined,
    };
    const reloadDocument = vi.fn<() => void>();
    render(
      <ApiClientContext value={client}>
        <SignOutProgressContext value={progress}>
          <SignOutFlow
            userId={41}
            reloadDocument={reloadDocument}
            onFailed={vi.fn()}
            focusWithoutButton={vi.fn()}
          >
            <SignOutSection />
          </SignOutFlow>
        </SignOutProgressContext>
      </ApiClientContext>,
    );
    await userEvent.setup().click(screen.getByRole('button', { name: 'Salir' }));
    await waitFor(() => expect(reloadDocument).toHaveBeenCalledOnce());
    expect(events).toEqual(['flush', '/api/auth/logout', 'after keep']);
  });
});
