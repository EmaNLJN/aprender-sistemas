import { screen, waitFor } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { sessionStore, type PublishedUser } from '../../../entities/session';
import type { FetchLike } from '../../../shared/api/http';
import { createFakeFetch } from '../../../shared/api/http/fake-fetch';
import {
  renderAccess,
  resetSession,
  stubDialogs,
  withReplies,
  type AccessUser,
} from './render-access';

const ANA: PublishedUser = {
  id: 41,
  name: 'Ana Pérez',
  email: 'ana@x.com',
  role: 'student',
  privacyAccepted: true,
};
const SENT =
  'Si el email corresponde a una cuenta, te llega un enlace para elegir una contraseña nueva. Vence en 60 minutos.';
const ACCEPTED = {
  status: 202,
  json: {
    message:
      'Si hay una cuenta con ese email, te mandamos un enlace para elegir otra contraseña. Revisá tu correo en unos minutos.',
  },
};
const NO_MAIL_HINT =
  '¿Te olvidaste la contraseña? Pedile un enlace nuevo a quien administra el taller.';

beforeAll(stubDialogs);

function withMail(passwordReset: boolean, account: PublishedUser | null = null): void {
  resetSession(account);
  sessionStore.setState({ features: { passwordReset, registration: false } });
}

async function typeInto(user: AccessUser, label: string, value: string): Promise<void> {
  await user.click(screen.getByLabelText(label));
  await user.paste(value);
}

async function openForgot(user: AccessUser, email = ''): Promise<void> {
  if (email !== '') await typeInto(user, 'Email', email);
  await user.click(screen.getByRole('button', { name: '¿Te olvidaste la contraseña?' }));
  await screen.findByRole('heading', { name: 'Recuperá tu contraseña' });
}

async function requestLink(user: AccessUser): Promise<void> {
  await user.click(screen.getByRole('button', { name: 'Mandarme el enlace' }));
}

describe('asking for the reset link by mail', () => {
  beforeEach(() => {
    withMail(true);
  });

  it('offers no «¿Te olvidaste la contraseña?» button nor link while the taller has no mail', () => {
    withMail(false);
    withReplies([]);
    expect(screen.queryByRole('button', { name: '¿Te olvidaste la contraseña?' })).toBeNull();
    expect(screen.queryByRole('link', { name: '¿Te olvidaste la contraseña?' })).toBeNull();
    expect(screen.getByText(NO_MAIL_HINT)).toBeInTheDocument();
  });

  it('opens its screen with the email already typed and the focus on it', async () => {
    const { user } = withReplies([]);
    await openForgot(user, 'ana@x.com');
    const email = screen.getByLabelText('Email');
    expect(email).toHaveValue('ana@x.com');
    await waitFor(() => expect(email).toHaveFocus());
    expect(screen.queryByText(NO_MAIL_HINT)).toBeNull();
  });

  it('sends the email without X-Taller-User and shows the same text for an email with an account and one without', async () => {
    const { user, calls } = withReplies([ACCEPTED, ACCEPTED]);
    await openForgot(user, 'ana@x.com');
    await requestLink(user);
    const first = await screen.findByRole('status');
    expect(first).toHaveTextContent(SENT);
    expect(first).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Volver al ingreso' }));
    expect(screen.getByLabelText('Email')).toHaveValue('ana@x.com');
    await user.clear(screen.getByLabelText('Email'));
    await openForgot(user, 'nadie@x.com');
    await requestLink(user);
    expect(await screen.findByRole('status')).toHaveTextContent(SENT);
    expect(calls.map((call) => call.body)).toEqual([
      { email: 'ana@x.com' },
      { email: 'nadie@x.com' },
    ]);
    expect(calls.map((call) => call.headers['x-taller-user'])).toEqual([undefined, undefined]);
  });

  it('does not send X-Taller-User even when the access opens over a session', async () => {
    withMail(true, ANA);
    const { user, calls } = withReplies([ACCEPTED], {});
    await openForgot(user, 'ana@x.com');
    await requestLink(user);
    await screen.findByRole('status');
    expect(calls[0]?.headers['x-taller-user']).toBeUndefined();
  });

  it('shows the message of the server and the way without mail when the taller cannot send mail', async () => {
    const { user } = withReplies([
      {
        status: 503,
        headers: { 'Retry-After': '3600' },
        json: { message: 'El taller no puede mandar correos por ahora.', code: 'mail_unavailable' },
      },
    ]);
    await openForgot(user, 'ana@x.com');
    await requestLink(user);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('El taller no puede mandar correos por ahora.');
    expect(alert).toHaveTextContent('Pedile el enlace a quien administra el taller.');
    expect(screen.getByRole('button', { name: 'Mandarme el enlace' })).toBeEnabled();
  });

  it('says how long to wait after too many requests and keeps the button waiting', async () => {
    const { user } = withReplies([
      {
        status: 429,
        headers: { 'Retry-After': '120' },
        json: {
          message: 'Demasiados intentos. Esperá un momento antes de volver a probar.',
          code: 'too_many_requests',
        },
      },
    ]);
    await openForgot(user, 'ana@x.com');
    await requestLink(user);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Podés volver a intentar en 2 minutos.',
    );
    expect(screen.getByRole('button', { name: 'Mandarme el enlace' })).toBeDisabled();
  });

  it('marks the email that the server refuses', async () => {
    const { user } = withReplies([
      {
        status: 422,
        json: {
          message: 'Hay datos que corregir.',
          code: 'validation_failed',
          errors: { email: ['El campo email debe ser un email válido.'] },
        },
      },
    ]);
    await openForgot(user, 'ana@');
    await requestLink(user);
    const email = screen.getByLabelText('Email');
    await waitFor(() => expect(email).toHaveAttribute('aria-invalid', 'true'));
    expect(email).toHaveAccessibleDescription('El campo email debe ser un email válido.');
    expect(email).toHaveFocus();
  });

  it('keeps the button busy while the server answers and sends once', async () => {
    let answer: () => void = () => {};
    const answered = new Promise<void>((resolve) => {
      answer = resolve;
    });
    const fake = createFakeFetch([ACCEPTED]);
    const fetch: FetchLike = async (path, init) => {
      await answered;
      return fake.fetch(path, init);
    };
    const { user } = renderAccess(fetch);
    await openForgot(user, 'ana@x.com');
    await user.dblClick(screen.getByRole('button', { name: 'Mandarme el enlace' }));
    expect(await screen.findByRole('button', { name: 'Mandando…' })).toBeDisabled();
    answer();
    await screen.findByRole('status');
    expect(fake.calls).toHaveLength(1);
  });

  it('asks for the email before sending, and goes back to the sign-in with what was typed', async () => {
    const { user, calls } = withReplies([]);
    await openForgot(user);
    await requestLink(user);
    await waitFor(() =>
      expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Completá este campo.'),
    );
    expect(calls).toHaveLength(0);
    await typeInto(user, 'Email', 'ana@x.com');
    await user.click(screen.getByRole('button', { name: 'Volver al ingreso' }));
    expect(await screen.findByRole('heading', { name: 'Ingresá al taller' })).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveValue('ana@x.com');
  });
});
