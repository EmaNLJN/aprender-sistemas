import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PublishedUser } from '../../../entities/session';
import type { FetchLike } from '../../../shared/api/http';
import { createFakeFetch } from '../../../shared/api/http/fake-fetch';
import type { SignOutProgress } from '../model/sign-out';
import { renderAccess, resetSession, stubDialogs, withReplies } from './render-access';

const ANA_BEFORE: PublishedUser = {
  id: 41,
  name: 'Ana Pérez',
  email: 'ana@x.com',
  role: 'student',
  privacyAccepted: false,
};
const CHANGED =
  'El aviso de privacidad cambió desde la última vez que lo aceptaste. Leelo y aceptalo para seguir.';

beforeAll(stubDialogs);

beforeEach(() => {
  resetSession(ANA_BEFORE);
});

afterEach(() => {
  vi.useRealTimers();
});

const RATE_LIMIT = {
  status: 429,
  headers: { 'Retry-After': '60' },
  json: { message: 'Demasiados intentos.', code: 'too_many_requests' },
};
const unanswered = () => new Promise<Response>(() => {});

describe('accepting the notice again', () => {
  it('shows the current notice and accepts it with its version and X-Taller-User', async () => {
    const { user, signedIn, calls } = withReplies([{ status: 204 }]);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Aviso de privacidad' }),
    ).toBeInTheDocument();
    expect(screen.getByText(CHANGED)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Aviso de privacidad' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Acepto' }));
    await expect(signedIn).resolves.toEqual({ ...ANA_BEFORE, privacyAccepted: true });
    expect(calls[0]?.path).toBe('/api/me/privacy');
    expect(calls[0]?.body).toEqual({ privacyVersion: '2026-12-dev-3' });
    expect(calls[0]?.headers['x-taller-user']).toBe('41');
  });

  it('does not accept with a second Enter right after the sign-in', async () => {
    resetSession();
    const { user, calls } = withReplies([{ status: 200, json: { data: ANA_BEFORE } }]);
    await user.type(screen.getByLabelText('Email'), 'ana@x.com');
    await user.type(screen.getByLabelText('Contraseña'), 'una frase larga{Enter}');
    const heading = await screen.findByRole('heading', { name: 'Aviso de privacidad' });
    await waitFor(() => expect(heading).toHaveFocus());
    await user.keyboard('{Enter}');
    expect(calls.map((call) => call.path)).toEqual(['/api/auth/login']);
  });

  it('asks to reload when the server has another version, and does not retry', async () => {
    const { user, calls, reloadDocument } = withReplies([
      {
        status: 422,
        json: {
          message: 'Hay datos que corregir.',
          code: 'validation_failed',
          errors: {
            privacyVersion: ['El aviso de privacidad cambió: leelo de nuevo antes de aceptarlo.'],
          },
        },
      },
    ]);
    await user.click(screen.getByRole('button', { name: 'Acepto' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'El aviso de privacidad cambió: recargá la página para leer el vigente.',
    );
    expect(calls).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Recargar' }));
    expect(reloadDocument).toHaveBeenCalledOnce();
  });

  it('goes to the sign-in when the session ended', async () => {
    const { user } = withReplies([
      { status: 401, json: { message: 'Iniciá sesión para continuar.', code: 'unauthenticated' } },
    ]);
    await user.click(screen.getByRole('button', { name: 'Acepto' }));
    expect(await screen.findByRole('heading', { name: 'Ingresá al taller' })).toBeInTheDocument();
    expect(screen.getByText('Tu sesión venció. Ingresá de nuevo para seguir.')).toBeInTheDocument();
  });

  it('signs out and reloads with «Salir»', async () => {
    const { user, calls, reloadDocument } = withReplies([{ status: 204 }]);
    await user.click(screen.getByRole('button', { name: 'Salir' }));
    expect(calls[0]?.path).toBe('/api/auth/logout');
    expect(reloadDocument).toHaveBeenCalledOnce();
  });

  it('sends the progress queue before «Salir» and keeps what could not leave', async () => {
    const events: string[] = [];
    const progress: SignOutProgress = {
      flushNow: async () => {
        events.push('flush');
        return { kind: 'left', count: 2, reason: 'error', keepable: true };
      },
      afterSignOut: (choice) => events.push(`after ${choice}`),
      forgetAccount: () => undefined,
    };
    const fetch: FetchLike = async (path) => {
      events.push(path);
      return new Response(null, { status: 204 });
    };
    const { user, reloadDocument } = renderAccess(fetch, undefined, [], progress);
    await user.click(screen.getByRole('button', { name: 'Salir' }));
    await waitFor(() => expect(reloadDocument).toHaveBeenCalledOnce());
    expect(events).toEqual(['flush', '/api/auth/logout', 'after keep']);
  });

  it('asks for the notice after a sign-in whose account has an older one', async () => {
    resetSession();
    const { user, signedIn } = withReplies([
      { status: 200, json: { data: ANA_BEFORE } },
      { status: 204 },
    ]);
    await user.type(screen.getByLabelText('Email'), 'ana@x.com');
    await user.type(screen.getByLabelText('Contraseña'), 'una frase larga para el taller');
    await user.click(screen.getByRole('button', { name: 'Ingresar' }));
    expect(await screen.findByRole('heading', { name: 'Aviso de privacidad' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Acepto' }));
    await expect(signedIn).resolves.toEqual({ ...ANA_BEFORE, privacyAccepted: true });
  });

  it('keeps both buttons busy while the notice is accepted', async () => {
    const { user } = renderAccess(unanswered);
    await user.click(screen.getByRole('button', { name: 'Acepto' }));
    expect(screen.getByRole('button', { name: 'Guardando…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Salir' })).toBeDisabled();
  });

  it('keeps both buttons busy while it signs out', async () => {
    const { user } = renderAccess(unanswered);
    await user.click(screen.getByRole('button', { name: 'Salir' }));
    expect(screen.getByRole('button', { name: 'Saliendo…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Acepto' })).toBeDisabled();
  });

  it.each(['Acepto', 'Salir'])(
    'holds both buttons until the Retry-After of a rate limit on «%s» has passed',
    async (button) => {
      vi.useFakeTimers();
      renderAccess(createFakeFetch([RATE_LIMIT]).fetch);
      fireEvent.click(screen.getByRole('button', { name: button }));
      await act(() => vi.advanceTimersByTimeAsync(0));
      expect(screen.getByRole('alert')).toHaveTextContent('Podés volver a intentar en 1 minuto.');
      await act(() => vi.advanceTimersByTimeAsync(59_000));
      expect(screen.getByRole('button', { name: 'Acepto' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Salir' })).toBeDisabled();
      await act(() => vi.advanceTimersByTimeAsync(1_000));
      expect(screen.getByRole('button', { name: 'Acepto' })).toBeEnabled();
      expect(screen.getByRole('button', { name: 'Salir' })).toBeEnabled();
    },
  );

  it('says the session could not be closed when «Salir» fails', async () => {
    const { user, reloadDocument } = withReplies([{ status: 502, text: '<html>' }]);
    await user.click(screen.getByRole('button', { name: 'Salir' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cerrar la sesión.');
    expect(reloadDocument).not.toHaveBeenCalled();
  });

  it.each(['Acepto', 'Salir'])(
    'offers to reload when «%s» finds the session of another account',
    async (button) => {
      const { user, reloadDocument } = withReplies([
        {
          status: 409,
          json: {
            message: 'La sesión cambió de cuenta: recargá la página.',
            code: 'account_mismatch',
          },
        },
      ]);
      await user.click(screen.getByRole('button', { name: button }));
      await user.click(await screen.findByRole('button', { name: 'Recargar' }));
      expect(reloadDocument).toHaveBeenCalledOnce();
    },
  );
});
