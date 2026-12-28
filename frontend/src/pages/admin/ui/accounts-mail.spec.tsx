import { screen, within } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminUserBodyFactory, pageBody } from '../model/admin.factory';
import AccountsSection from './AccountsSection';
import { OLGA, renderAdmin, signInAs, signInWithMail, stubDialogs } from './render-admin';

const ANA = adminUserBodyFactory.build({ id: 12, name: 'Ana Pérez', email: 'ana@x.com' });
const BETO = adminUserBodyFactory.build({ id: 13, name: 'Beto Gómez', role: 'admin' });
const DANI = adminUserBodyFactory.build({ id: 15, name: 'Dani Paz', status: 'disabled' });
const RESET = 'Mandarle un enlace para elegir contraseña a Ana Pérez';
const TOO_MANY = {
  message: 'Demasiados intentos. Esperá un momento antes de volver a probar.',
  code: 'too_many_requests',
};

function renderSection(replies: Parameters<typeof renderAdmin>[1]) {
  return renderAdmin(<AccountsSection ownId={OLGA.id} />, replies);
}

beforeAll(stubDialogs);
beforeEach(() => signInWithMail());

describe('the reset link of a student', () => {
  it('is offered last, only to an active student and only with mail', async () => {
    renderSection([{ status: 200, json: pageBody([ANA, BETO, DANI]) }]);
    const table = await screen.findByRole('table', { name: 'Cuentas del taller, por nombre' });
    const ana = within(table).getByRole('row', { name: /Ana Pérez/ });
    const anaActions = within(ana).getByRole('group', { name: 'Acciones sobre Ana Pérez' });
    expect(within(anaActions).getAllByRole('button').at(-1)).toHaveTextContent(RESET);
    for (const name of [/Beto Gómez/, /Dani Paz/]) {
      expect(
        within(within(table).getByRole('row', { name })).queryByRole('button', {
          name: /Mandarle un enlace/,
        }),
      ).toBeNull();
    }
  });

  it('is not offered without mail', async () => {
    signInAs();
    renderSection([{ status: 200, json: pageBody([ANA]) }]);
    await screen.findByRole('table');
    expect(screen.queryByRole('button', { name: RESET })).toBeNull();
  });

  it('goes out after the confirmation, says where and for how long and gives the focus back', async () => {
    const { user, calls } = renderSection([
      { status: 200, json: pageBody([ANA]) },
      { status: 202 },
    ]);
    await user.click(await screen.findByRole('button', { name: RESET }));
    const dialog = screen.getByRole('dialog', {
      name: '¿Mandarle a Ana Pérez un enlace para elegir contraseña?',
    });
    expect(dialog).toHaveTextContent(
      'Le llega por correo a ana@x.com y vence en 60 minutos. Hasta que elija otra, su contraseña de ahora sigue valiendo.',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Mandar el enlace' }));
    expect(calls[1]).toMatchObject({ method: 'POST', path: '/api/admin/users/12/password-reset' });
    expect(calls[1]?.headers['x-taller-user']).toBe('1');
    expect(screen.getByRole('status')).toHaveTextContent(
      'Le mandamos un enlace a ana@x.com. Vence en 60 minutos.',
    );
    expect(screen.getByRole('button', { name: RESET })).toHaveFocus();
  });

  it('never says that the link went out when the server waits 60 seconds', async () => {
    const { user } = renderSection([
      { status: 200, json: pageBody([ANA]) },
      { status: 429, headers: { 'Retry-After': '45' }, json: TOO_MANY },
    ]);
    await user.click(await screen.findByRole('button', { name: RESET }));
    await user.click(screen.getByRole('button', { name: 'Mandar el enlace' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Podés volver a intentar en 45 segundos.');
    expect(screen.getByRole('button', { name: 'Mandar el enlace' })).toBeDisabled();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it.each([
    { status: 504 },
    { status: 500, json: { message: 'Algo salió mal.', code: 'server_error' } },
  ])('says that the link may have gone out when its answer is lost: $status', async (lost) => {
    const { user } = renderSection([
      { status: 200, json: pageBody([ANA]) },
      lost,
      { status: 200, json: pageBody([ANA]) },
    ]);
    await user.click(await screen.findByRole('button', { name: RESET }));
    await user.click(screen.getByRole('button', { name: 'Mandar el enlace' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(
      'Puede que el enlace haya salido igual. Si mandás otro, el anterior deja de valer.',
    );
    expect(alert).not.toHaveTextContent('volvimos a pedir la lista');
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('says that the account is gone on a 404', async () => {
    const { user } = renderSection([
      { status: 200, json: pageBody([ANA]) },
      { status: 404, json: { message: 'No encontramos lo que buscabas.', code: 'not_found' } },
      { status: 200, json: pageBody([]) },
    ]);
    await user.click(await screen.findByRole('button', { name: RESET }));
    await user.click(screen.getByRole('button', { name: 'Mandar el enlace' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Esa cuenta ya no existe.');
  });

  it('explains a 422 of the server and asks for the page again', async () => {
    const { user, calls } = renderSection([
      { status: 200, json: pageBody([ANA]) },
      {
        status: 422,
        json: {
          message: 'Hay datos que corregir.',
          code: 'validation_failed',
          errors: { user: ['Sólo se puede recuperar el acceso de una cuenta activa.'] },
        },
      },
      { status: 200, json: pageBody([{ ...ANA, status: 'disabled' }]) },
    ]);
    await user.click(await screen.findByRole('button', { name: RESET }));
    await user.click(screen.getByRole('button', { name: 'Mandar el enlace' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Sólo se puede recuperar el acceso de una cuenta activa.',
    );
    await vi.waitFor(() => expect(calls).toHaveLength(3));
    expect(calls[2]?.method).toBe('GET');
  });

  it('points to the console when the workshop cannot send mail', async () => {
    const { user } = renderSection([
      { status: 200, json: pageBody([ANA]) },
      {
        status: 503,
        headers: { 'Retry-After': '3600' },
        json: { message: 'El taller no puede mandar correos por ahora.', code: 'mail_unavailable' },
      },
    ]);
    await user.click(await screen.findByRole('button', { name: RESET }));
    await user.click(screen.getByRole('button', { name: 'Mandar el enlace' }));
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('El taller no puede mandar correos por ahora.');
    expect(alert).toHaveTextContent(
      'Para recuperar el acceso de alguien, generá el enlace con la consola del taller (taller:password-reset-link).',
    );
    expect(alert).not.toHaveTextContent('Usá un enlace para copiar.');
  });
});
