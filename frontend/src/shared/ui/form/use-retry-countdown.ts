import { useCallback, useEffect, useRef, useState } from 'react';

// setTimeout fires at once beyond this delay.
const LONGEST_TIMER_MS = 2 ** 31 - 1;

const useRetryCountdown = () => {
  const [waiting, setWaiting] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timerRef.current), []);
  const start = useCallback((seconds: number) => {
    clearTimeout(timerRef.current);
    if (seconds <= 0) return;
    setWaiting(true);
    const waitInStretches = (ms: number): void => {
      timerRef.current = setTimeout(
        () => (ms > LONGEST_TIMER_MS ? waitInStretches(ms - LONGEST_TIMER_MS) : setWaiting(false)),
        Math.min(ms, LONGEST_TIMER_MS),
      );
    };
    waitInStretches(seconds * 1000);
  }, []);
  const stop = useCallback(() => {
    clearTimeout(timerRef.current);
    setWaiting(false);
  }, []);
  return { waiting, start, stop };
};

export default useRetryCountdown;
