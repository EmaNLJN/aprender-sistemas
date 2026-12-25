import { createStore } from 'zustand/vanilla';

export interface ToastState {
  readonly message: string;
  readonly visible: boolean;
  // Grows with every notice: a repeated text is announced again.
  readonly count: number;
}

const TOAST_MS = 4500;

export const toastState = createStore<ToastState>(() => ({
  message: '',
  visible: false,
  count: 0,
}));

let hideTimer: ReturnType<typeof setTimeout> | undefined;

export function notify(message: string): void {
  clearTimeout(hideTimer);
  toastState.setState(({ count }) => ({ message, visible: true, count: count + 1 }));
  hideTimer = setTimeout(() => toastState.setState({ visible: false }), TOAST_MS);
}
