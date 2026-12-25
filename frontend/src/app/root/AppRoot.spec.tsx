import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootScreens } from '../boot/boot-screens';
import AppRoot from './AppRoot';

const broken = vi.hoisted(() => ({ account: false, toast: false }));

vi.mock('../account/AccountRoot', () => ({
  default: () => {
    if (broken.account) throw new Error('the account broke');
    return null;
  },
}));

vi.mock('../shell/ToastRegion', async () => {
  const { useLayoutEffect, useState } = await import('react');
  const ToastRegion = () => {
    const [mounted, setMounted] = useState(false);
    useLayoutEffect(() => setMounted(true), []);
    if (mounted && broken.toast) throw new Error('the frame broke once it was there');
    return null;
  };
  return { default: ToastRegion };
});

describe('the root', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    Object.assign(broken, { account: false, toast: false });
    bootScreens.setState({ connecting: false, main: { kind: 'none' } });
    vi.restoreAllMocks();
  });

  it('an account that cannot be drawn leaves the menu and the page alone', () => {
    broken.account = true;

    render(<AppRoot />);

    expect(screen.getByRole('link', { name: 'Mi recorrido' })).toBeVisible();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(console.error).toHaveBeenCalledWith('No se pudo mostrar la cuenta.', expect.any(Error));
  });

  it('a frame that fails every time leaves the screen that offers to reload', async () => {
    broken.toast = true;

    render(<AppRoot />);
    await act(async () => vi.waitFor(() => screen.getByRole('button', { name: 'Recargar' })));

    expect(screen.getByRole('heading', { name: 'No se pudo abrir el taller' })).toBeVisible();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });
});
