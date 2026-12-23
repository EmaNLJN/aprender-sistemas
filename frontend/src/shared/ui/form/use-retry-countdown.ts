import { useCallback, useEffect, useRef, useState } from 'react';

const useRetryCountdown = () => {
  const [waiting, setWaiting] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timerRef.current), []);
  const start = useCallback((seconds: number) => {
    clearTimeout(timerRef.current);
    if (seconds <= 0) return;
    setWaiting(true);
    timerRef.current = setTimeout(() => setWaiting(false), seconds * 1000);
  }, []);
  return { waiting, start };
};

export default useRetryCountdown;
