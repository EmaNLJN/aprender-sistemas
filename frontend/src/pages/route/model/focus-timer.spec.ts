import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createFocusTimer,
  displayedSeconds,
  FOCUS_FINISHED_NOTICE,
  timerButtonLabel,
  timerDigits,
  type FocusTimer,
} from './focus-timer';

const START = new Date('2026-10-05T15:00:00.000Z');

function shown(timer: FocusTimer, minutes = 25): { digits: string; label: string } {
  const state = timer.state.getState();
  const seconds = displayedSeconds(state, minutes);
  return { digits: timerDigits(seconds), label: timerButtonLabel(state.phase, seconds, minutes) };
}

describe('the focus timer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(START);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('rests at the chosen duration without any timer', () => {
    const timer = createFocusTimer();
    expect(shown(timer, 45)).toEqual({ digits: '45:00', label: 'Iniciar foco' });
    expect(vi.getTimerCount()).toBe(0);
  });

  it('counts down from the deadline with a single 500 ms interval', () => {
    const timer = createFocusTimer();
    timer.toggle(25, vi.fn());
    expect(shown(timer)).toEqual({ digits: '25:00', label: 'Pausar' });
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(999);
    expect(shown(timer).digits).toBe('25:00');
    vi.advanceTimersByTime(1);
    expect(shown(timer).digits).toBe('24:59');
    vi.advanceTimersByTime(59_000);
    expect(shown(timer).digits).toBe('24:00');
    expect(vi.getTimerCount()).toBe(1);
  });

  it('pausing freezes the remaining time and leaves no timer alive', () => {
    const timer = createFocusTimer();
    timer.toggle(25, vi.fn());
    vi.advanceTimersByTime(60_000);
    timer.toggle(25, vi.fn());
    expect(shown(timer)).toEqual({ digits: '24:00', label: 'Continuar' });
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(600_000);
    expect(shown(timer).digits).toBe('24:00');
  });

  it('continuing starts again from the remaining time', () => {
    const timer = createFocusTimer();
    timer.toggle(25, vi.fn());
    vi.advanceTimersByTime(60_000);
    timer.toggle(25, vi.fn());
    timer.toggle(25, vi.fn());
    expect(shown(timer)).toEqual({ digits: '24:00', label: 'Pausar' });
    vi.advanceTimersByTime(60_000);
    expect(shown(timer).digits).toBe('23:00');
  });

  it('a pause within the first second shows «Iniciar foco» and resumes from the full duration', () => {
    const timer = createFocusTimer();
    timer.toggle(25, vi.fn());
    vi.advanceTimersByTime(400);
    timer.toggle(25, vi.fn());
    expect(shown(timer)).toEqual({ digits: '25:00', label: 'Iniciar foco' });
    timer.toggle(25, vi.fn());
    vi.advanceTimersByTime(1_000);
    expect(shown(timer).digits).toBe('24:59');
  });

  it('announces the end once, stops at 00:00 and leaves no timer alive', () => {
    const timer = createFocusTimer();
    const notify = vi.fn();
    timer.toggle(25, notify);
    vi.advanceTimersByTime(1_500_000);
    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledWith(FOCUS_FINISHED_NOTICE);
    expect(shown(timer)).toEqual({ digits: '00:00', label: 'Iniciar foco' });
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(60_000);
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it('a pause at the deadline ends the session and announces it once', () => {
    const timer = createFocusTimer();
    const notify = vi.fn();
    timer.toggle(25, notify);
    vi.advanceTimersByTime(1_499_700);
    vi.setSystemTime(START.getTime() + 1_500_000);
    timer.toggle(25, notify);
    expect(notify).toHaveBeenCalledTimes(1);
    expect(shown(timer)).toEqual({ digits: '00:00', label: 'Iniciar foco' });
    expect(vi.getTimerCount()).toBe(0);
  });

  it('starts again from the chosen duration after the end', () => {
    const timer = createFocusTimer();
    timer.toggle(25, vi.fn());
    vi.advanceTimersByTime(1_500_000);
    timer.toggle(15, vi.fn());
    expect(shown(timer, 15)).toEqual({ digits: '15:00', label: 'Pausar' });
  });

  it('reset stops it and goes back to the chosen duration', () => {
    const timer = createFocusTimer();
    timer.toggle(25, vi.fn());
    vi.advanceTimersByTime(60_000);
    timer.reset();
    expect(timer.state.getState().phase).toBe('idle');
    expect(shown(timer, 45)).toEqual({ digits: '45:00', label: 'Iniciar foco' });
    expect(vi.getTimerCount()).toBe(0);
  });

  it('reset before any use does nothing and creates no timer', () => {
    const timer = createFocusTimer();
    const listener = vi.fn();
    timer.state.subscribe(listener);
    timer.reset();
    expect(listener).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('timerDigits', () => {
  it.each([
    [1500, '25:00'],
    [2700, '45:00'],
    [900, '15:00'],
    [59, '00:59'],
    [0, '00:00'],
  ])('shows %i seconds as %s', (seconds, digits) => {
    expect(timerDigits(seconds)).toBe(digits);
  });
});
