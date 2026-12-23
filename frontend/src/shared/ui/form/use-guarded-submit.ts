import { useCallback, useRef } from 'react';

const useGuardedSubmit = <A extends unknown[]>(handler: (...args: A) => Promise<void>) => {
  const pendingRef = useRef(false);
  return useCallback(
    async (...args: A): Promise<void> => {
      if (pendingRef.current) return;
      pendingRef.current = true;
      try {
        await handler(...args);
      } finally {
        pendingRef.current = false;
      }
    },
    [handler],
  );
};

export default useGuardedSubmit;
