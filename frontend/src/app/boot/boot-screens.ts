import { flushSync } from 'react-dom';
import { createStore } from 'zustand/vanilla';
import type { ContentFailureKind } from '../../shared/api/content';
import type { GateView } from './content-gate';
import type { SessionView } from './session-view';

export type MainScreen =
  | { readonly kind: 'none' }
  | { readonly kind: 'loading-content' }
  | { readonly kind: 'content-failed'; readonly failure: ContentFailureKind; retry(): void }
  | { readonly kind: 'loading-progress' }
  | { readonly kind: 'boot-failed'; reload(): void };

export interface BootScreens {
  readonly connecting: boolean;
  readonly main: MainScreen;
}

export const CONTENT_RETRY_ID = 'content-retry';
export const BOOT_RELOAD_ID = 'boot-reload';

export const bootScreens = createStore<BootScreens>(() => ({
  connecting: false,
  main: { kind: 'none' },
}));

function show(next: Partial<BootScreens>): void {
  // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- the stages are not React: the screen has to exist before it takes the focus
  flushSync(() => bootScreens.setState(next));
}

const focusById = (id: string): void => document.getElementById(id)?.focus();

export const gateView: GateView = {
  showLoading() {
    const hadFocus = document.activeElement?.id === CONTENT_RETRY_ID;
    show({ main: { kind: 'loading-content' } });
    if (hadFocus) focusById('main');
  },
  showFailure({ kind: failure }, retry) {
    show({ main: { kind: 'content-failed', failure, retry } });
    focusById(CONTENT_RETRY_ID);
  },
  clear: () => show({ main: { kind: 'none' } }),
};

export const sessionView: SessionView = {
  showLoading: () => show({ connecting: true }),
  clear: () => show({ connecting: false }),
};

export const progressView: SessionView = {
  showLoading: () => show({ main: { kind: 'loading-progress' } }),
  clear: () => show({ main: { kind: 'none' } }),
};

export function showBootFailed(reload: () => void): void {
  show({ main: { kind: 'boot-failed', reload } });
  focusById(BOOT_RELOAD_ID);
}
