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

function secondsUntil(deadline: number): number {
  return Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
}

export function createFocusTimer(): FocusTimer {
  const state = createStore<FocusTimerState>(() => IDLE);
  let ticker: ReturnType<typeof setInterval> | undefined;
  let announce: (message: string) => void = () => undefined;

  function stopTicking(): void {
    if (ticker === undefined) return;
    clearInterval(ticker);
    ticker = undefined;
  }

  function finish(): void {
    stopTicking();
    state.setState({ phase: 'finished', remaining: 0, deadline: 0 });
    announce(FOCUS_FINISHED_NOTICE);
  }

  function tick(): void {
    const remaining = secondsUntil(state.getState().deadline);
    if (remaining === 0) {
      finish();
      return;
    }
    if (remaining !== state.getState().remaining) state.setState({ remaining });
  }

  function start(minutes: number): void {
    const current = state.getState();
    const seconds = current.phase === 'paused' ? current.remaining : minutes * 60;
    state.setState({ phase: 'running', remaining: seconds, deadline: Date.now() + seconds * 1000 });
    ticker = setInterval(tick, FOCUS_TICK_MS);
  }

  function pause(): void {
    const remaining = secondsUntil(state.getState().deadline);
    if (remaining === 0) {
      finish();
      return;
    }
    stopTicking();
    state.setState({ phase: 'paused', remaining, deadline: 0 });
  }

  return {
    state,
    toggle(minutes, notify) {
      if (state.getState().phase === 'running') {
        pause();
        return;
      }
      announce = notify;
      start(minutes);
    },
    reset() {
      stopTicking();
      state.setState(IDLE, true);
    },
  };
}

export function displayedSeconds(
  state: Pick<FocusTimerState, 'phase' | 'remaining'>,
  minutes: number,
): number {
  return state.phase === 'idle' ? minutes * 60 : state.remaining;
}

export function timerDigits(seconds: number): string {
  const minutesPart = String(Math.floor(seconds / 60)).padStart(2, '0');
  const secondsPart = String(seconds % 60).padStart(2, '0');
  return `${minutesPart}:${secondsPart}`;
}

export function timerButtonLabel(phase: FocusTimerPhase, seconds: number, minutes: number): string {
  if (phase === 'running') return 'Pausar';
  if (seconds === minutes * 60 || seconds === 0) return 'Iniciar foco';
  return 'Continuar';
}

export const focusTimer: FocusTimer = createFocusTimer();
