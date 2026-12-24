import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetSession, stubDialogs } from '../../../features/sign-in/ui/render-access';
import type { FetchLike } from '../../../shared/api/http';
import { cutBody, type FakeReply } from '../../../shared/api/http/fake-fetch';
import DownloadDataDialog from './DownloadDataDialog';
import {
  ANA,
  errorReply,
  holdAt,
  holdFirstReply,
  renderWithFetch,
  renderWithReplies,
  signInAgain,
  typeInto,
  type AccountUser,
} from './render-account';

type Save = (blob: Blob, filename: string) => void;

interface ClosableDownloadProps {
  readonly save: Save;
}

const PASSWORD = 'una frase larga para el taller';
const FILE = '{\n  "format": "taller-export-2",\n  "account": {"name": "Ana Pérez"}\n}\n';
const ATTACHMENT = {
  'Content-Type': 'application/json',
  'Content-Disposition': 'attachment; filename="taller-41-20261028.json"',
};
const CONFIRMED: FakeReply = { status: 201, json: {} };
const EXPORTED: FakeReply = { status: 200, text: FILE, headers: ATTACHMENT };
const EXPIRED = errorReply(
  423,
  'password_confirmation_required',
  'Confirmá tu contraseña para continuar.',
);
const TOO_MANY = 'Demasiados intentos. Esperá un momento antes de volver a probar.';

const ClosableDownload = ({ save }: ClosableDownloadProps) => {
  const [open, setOpen] = useState(true);
  return open ? <DownloadDataDialog save={save} onClose={() => setOpen(false)} /> : null;
};

beforeAll(stubDialogs);

beforeEach(() => {
  resetSession(ANA);
});

function renderDownload(replies: readonly FakeReply[]) {
  const save = vi.fn<Save>();
  const rendered = renderWithReplies(<DownloadDataDialog save={save} onClose={vi.fn()} />, replies);
  return { ...rendered, save };
}

async function download(user: AccountUser): Promise<void> {
  await typeInto(user, 'Tu contraseña', PASSWORD);
  await user.click(screen.getByRole('button', { name: 'Descargar mis datos' }));
}

describe('downloading the data of the account', () => {
  it('tells it apart from «Exportar mi progreso» and starts on the password', async () => {
    renderDownload([]);
    const dialog = screen.getByRole('dialog', { name: 'Descargá los datos de tu cuenta' });
    expect(dialog).toHaveTextContent(
      'No es el mismo archivo que «Exportar mi progreso» y no se importa en Método.',
    );
    expect(dialog).toHaveTextContent('Podés descargarlo hasta 3 veces por día.');
    await waitFor(() => expect(screen.getByLabelText('Tu contraseña')).toHaveFocus());
  });

  it('confirms the password and then saves the file with the name and the bytes of the server', async () => {
    const { user, calls, save } = renderDownload([CONFIRMED, EXPORTED]);
    await download(user);
    const result = await screen.findByRole('status');
    expect(result).toHaveTextContent('Listo: se descargó taller-41-20261028.json.');
    await waitFor(() => expect(result).toHaveFocus());
    expect(calls.map((call) => `${call.method} ${call.path}`)).toEqual([
      'POST /api/auth/confirm-password',
      'POST /api/me/export',
    ]);
    expect(calls[0]?.body).toEqual({ password: PASSWORD });
    expect(calls.map((call) => call.headers['x-taller-user'])).toEqual(['41', '41']);
    expect(save).toHaveBeenCalledOnce();
    const [blob, filename] = save.mock.calls[0]!;
    expect(filename).toBe('taller-41-20261028.json');
    expect(await blob.text()).toBe(FILE);
  });

  it('marks the password with its own text when it is wrong, and asks nothing else', async () => {
    const { user, calls, save } = renderDownload([
      errorReply(422, 'auth_failed', 'El email o la contraseña no son correctos.'),
    ]);
    await download(user);
    const field = screen.getByLabelText('Tu contraseña');
    await waitFor(() => expect(field).toHaveAttribute('aria-invalid', 'true'));
    expect(field).toHaveAccessibleDescription('La contraseña no es correcta.');
    await waitFor(() => expect(field).toHaveFocus());
    expect(screen.queryByText('El email o la contraseña no son correctos.')).toBeNull();
    expect(calls).toHaveLength(1);
    expect(save).not.toHaveBeenCalled();
  });

  it('asks for the password again when the confirmation expired before the export', async () => {
    const { user, calls, save } = renderDownload([CONFIRMED, EXPIRED, CONFIRMED, EXPORTED]);
    await download(user);
    const field = screen.getByLabelText('Tu contraseña');
    await waitFor(() =>
      expect(field).toHaveAccessibleDescription('Confirmá tu contraseña para continuar.'),
    );
    await waitFor(() => expect(field).toHaveFocus());
    expect(save).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Descargar mis datos' }));
    await screen.findByRole('status');
    expect(calls.map((call) => call.path)).toEqual([
      '/api/auth/confirm-password',
      '/api/me/export',
      '/api/auth/confirm-password',
      '/api/me/export',
    ]);
    expect(save).toHaveBeenCalledOnce();
  });

  it('says in hours and minutes how long to wait after the third download of the day', async () => {
    const { user } = renderDownload([
      CONFIRMED,
      errorReply(429, 'too_many_requests', TOO_MANY, { headers: { 'Retry-After': '30000' } }),
    ]);
    await download(user);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Podés volver a intentar en 8 horas y 20 minutos.',
    );
    expect(screen.getByRole('button', { name: 'Descargar mis datos' })).toBeDisabled();
  });

  it('offers to reload when the session belongs to another account', async () => {
    const { user, reloadDocument } = renderDownload([
      CONFIRMED,
      errorReply(409, 'account_mismatch', 'La sesión cambió de cuenta: recargá la página.'),
    ]);
    await download(user);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'La sesión cambió de cuenta: recargá la página.',
    );
    await user.click(screen.getByRole('button', { name: 'Recargar' }));
    expect(reloadDocument).toHaveBeenCalledOnce();
  });

  it('saves nothing when the download is cut halfway', async () => {
    const { user, save } = renderDownload([
      CONFIRMED,
      { status: 200, headers: ATTACHMENT, body: cutBody('{\n  "format"') },
    ]);
    await download(user);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos conectar con el taller. Revisá tu conexión y probá de nuevo.',
    );
    expect(save).not.toHaveBeenCalled();
  });

  it('goes back to the password, and says that it is still to be done, after signing in again', async () => {
    const { user } = renderWithReplies(<DownloadDataDialog save={vi.fn()} onClose={vi.fn()} />, [
      errorReply(401, 'unauthenticated', 'Iniciá sesión para continuar.'),
      { status: 200, json: { data: ANA } },
    ]);
    await download(user);
    await screen.findByRole('dialog', { name: 'Ingresá al taller' });
    await signInAgain(user, ANA.email, PASSWORD);
    await waitFor(() => expect(screen.getByLabelText('Tu contraseña')).toHaveFocus());
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Ya volviste a ingresar. Si todavía querés hacerlo, volvé a intentarlo.',
    );
  });

  it('requires the password, and asks nothing without it', async () => {
    const { user, calls } = renderDownload([CONFIRMED, EXPORTED]);
    await user.click(screen.getByRole('button', { name: 'Descargar mis datos' }));
    const field = screen.getByLabelText('Tu contraseña');
    expect(field).toHaveAttribute('aria-required', 'true');
    await waitFor(() => expect(field).toHaveAccessibleDescription('Completá este campo.'));
    expect(calls).toHaveLength(0);
  });

  it('puts the focus on the general notice', async () => {
    const { user } = renderDownload([
      CONFIRMED,
      errorReply(500, 'server_error', 'Algo salió mal.'),
    ]);
    await download(user);
    const notice = await screen.findByRole('alert');
    await waitFor(() => expect(notice).toHaveFocus());
  });

  it('sends once when the form is submitted twice before the button locks', async () => {
    const held = holdFirstReply([CONFIRMED, EXPORTED]);
    const save = vi.fn<Save>();
    const dialog = <DownloadDataDialog save={save} onClose={vi.fn()} />;
    const { user } = renderWithFetch(dialog, held.fetch, held.calls);
    await typeInto(user, 'Tu contraseña', PASSWORD);
    const form = screen.getByLabelText('Tu contraseña').closest('form')!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    await screen.findByRole('button', { name: 'Preparando el archivo…' });
    held.release();
    await screen.findByRole('status');
    expect(held.calls).toHaveLength(2);
    expect(save).toHaveBeenCalledOnce();
  });

  it('saves nothing when a 200 does not bring the data', async () => {
    const { user, save } = renderDownload([
      CONFIRMED,
      { status: 200, text: '<!DOCTYPE html><title>Portal</title>', headers: ATTACHMENT },
    ]);
    await download(user);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'El taller no respondió como esperábamos. Probá de nuevo en un rato.',
    );
    expect(save).not.toHaveBeenCalled();
  });

  it('cancels the export when the dialog closes, and saves nothing', async () => {
    const server = holdAt('/api/me/export', [CONFIRMED, EXPORTED]);
    let signal: AbortSignal | null | undefined;
    const fetch: FetchLike = (path, init) => {
      signal = init.signal;
      return server.fetch(path, init);
    };
    const save = vi.fn<Save>();
    const { user } = renderWithFetch(<ClosableDownload save={save} />, fetch, server.calls);
    await download(user);
    await waitFor(() => expect(server.calls).toHaveLength(2));
    await user.click(screen.getByRole('button', { name: 'Cerrar' }));
    await waitFor(() => expect(signal?.aborted).toBe(true));
    await act(async () => {
      server.release();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(save).not.toHaveBeenCalled();
  });

  it('does not export when the dialog closed while the password was being confirmed', async () => {
    const held = holdFirstReply([CONFIRMED, EXPORTED]);
    const save = vi.fn<Save>();
    const { user } = renderWithFetch(<ClosableDownload save={save} />, held.fetch, held.calls);
    await download(user);
    expect(await screen.findByRole('button', { name: 'Preparando el archivo…' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Cerrar' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Descargá los datos de tu cuenta' })).toBeNull(),
    );
    await act(async () => {
      held.release();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(held.calls.map((call) => call.path)).toEqual(['/api/auth/confirm-password']);
    expect(save).not.toHaveBeenCalled();
  });
});
