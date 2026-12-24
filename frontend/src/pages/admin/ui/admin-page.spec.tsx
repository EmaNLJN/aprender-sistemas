import { screen } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { pageBody } from '../model/admin.factory';
import AdminPage from './AdminPage';
import { renderAdmin, signInAs, stubDialogs } from './render-admin';

beforeAll(stubDialogs);
beforeEach(() => signInAs());

describe('the administration page', () => {
  it('mounts alone with the section it receives, focuses its title and closes through its action', async () => {
    const onClose = vi.fn();
    const { user, calls } = renderAdmin(
      <AdminPage initialSection="invitations" onClose={onClose} />,
      [{ status: 200, json: pageBody([]) }],
    );
    expect(screen.getByRole('heading', { name: 'Administración' })).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Invitaciones' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(await screen.findByText('No hay invitaciones con esos filtros.')).toBeInTheDocument();
    expect(calls[0]?.path).toMatch(/^\/api\/admin\/invitations\?/);
    await user.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(document.querySelectorAll('dialog')).toHaveLength(0);
  });

  it('switches between the two sections with the keyboard', async () => {
    const { user } = renderAdmin(<AdminPage initialSection="accounts" onClose={vi.fn()} />, [
      { status: 200, json: pageBody([]) },
    ]);
    expect(
      await screen.findByText('No hay cuentas con esa búsqueda o esos filtros.'),
    ).toBeInTheDocument();
    await user.tab();
    await user.tab();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Invitaciones' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: 'Invitaciones' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('heading', { name: 'Invitar' })).toBeInTheDocument();
  });
});
