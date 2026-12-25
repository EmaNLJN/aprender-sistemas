import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

async function freshToast() {
  vi.resetModules();
  return import('./toast');
}

describe('the toast', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts empty and hidden', async () => {
    const { toastState } = await freshToast();
    expect(toastState.getState()).toEqual({ message: '', visible: false, count: 0 });
  });

  it('shows a notice at once and hides it after 4.5 s, keeping its text', async () => {
    const { notify, toastState } = await freshToast();

    notify('Copia de progreso exportada.');
    expect(toastState.getState()).toMatchObject({
      message: 'Copia de progreso exportada.',
      visible: true,
    });

    vi.advanceTimersByTime(4499);
    expect(toastState.getState().visible).toBe(true);
    vi.advanceTimersByTime(1);
    expect(toastState.getState()).toMatchObject({
      message: 'Copia de progreso exportada.',
      visible: false,
    });
  });

  it('lets a second notice replace the first and restart the 4.5 s', async () => {
    const { notify, toastState } = await freshToast();

    notify('Primero.');
    vi.advanceTimersByTime(3000);
    notify('Segundo.');
    expect(toastState.getState().message).toBe('Segundo.');

    vi.advanceTimersByTime(4499);
    expect(toastState.getState().visible).toBe(true);
    vi.advanceTimersByTime(1);
    expect(toastState.getState().visible).toBe(false);
  });

  it('counts every notice, so that a repeated text is told apart', async () => {
    const { notify, toastState } = await freshToast();

    notify('Igual.');
    notify('Igual.');

    expect(toastState.getState().count).toBe(2);
  });
});
