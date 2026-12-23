import { createStore, type StoreApi } from 'zustand/vanilla';

export const FOCUS_TICK_MS = 500;
export const FOCUS_FINISHED_NOTICE =
  'Terminó tu rato de foco. Anotá qué entendiste y por dónde seguir.';

export type FocusTimerPhase = 'idle' | 'running' | 'paused' | 'finished';

export interface FocusTimerState {
  phase: FocusTimerPhase;
  remaining: number;
  deadline: number;
}

export interface FocusTimer {
  readonly state: StoreApi<FocusTimerState>;
  toggle(minutes: number, notify: (message: string) => void): void;
  reset(): void;
}

const IDLE: FocusTimerState = { phase: 'idle', remaining: 0, deadline: 0 };

export function createFocusTimer(): FocusTimer {
  return {
    state: createStore<FocusTimerState>(() => IDLE),
    toggle() {
      throw new Error('not implemented');
    },
    reset() {
      throw new Error('not implemented');
    },
  };
}

export const displayedSeconds: (
  state: Pick<FocusTimerState, 'phase' | 'remaining'>,
  minutes: number,
) => number = () => {
  throw new Error('not implemented');
};

export const timerDigits: (seconds: number) => string = () => {
  throw new Error('not implemented');
};

export const timerButtonLabel: (
  phase: FocusTimerPhase,
  seconds: number,
  minutes: number,
) => string = () => {
  throw new Error('not implemented');
};

export const focusTimer: FocusTimer = createFocusTimer();
