import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { notify, toastState } from './toast';
import ToastRegion from './ToastRegion';

describe('the toast region', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    toastState.setState(toastState.getInitialState());
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('is an empty polite status region before any notice', () => {
    const { container } = render(<ToastRegion />);

    expect(container.innerHTML).toBe('<div id="toast" role="status" aria-live="polite"></div>');
    expect(screen.getByRole('status').childNodes).toHaveLength(0);
  });

  it('shows the notice and keeps its text when it hides', () => {
    render(<ToastRegion />);
    const region = screen.getByRole('status');

    act(() => notify('Copia de progreso exportada.'));
    expect(region).toHaveTextContent('Copia de progreso exportada.');
    expect(region).toHaveClass('visible');

    act(() => {
      vi.advanceTimersByTime(4500);
    });
    expect(region).toHaveTextContent('Copia de progreso exportada.');
    expect(region).not.toHaveClass('visible');
  });

  it('writes a repeated notice as a new node, so that it is announced again', () => {
    render(<ToastRegion />);
    act(() => notify('Copia de progreso exportada.'));
    const first = screen.getByRole('status').firstChild;

    act(() => notify('Copia de progreso exportada.'));

    const second = screen.getByRole('status').firstChild;
    expect(second).not.toBe(first);
    expect(second?.textContent).toBe('Copia de progreso exportada.');
  });
});
