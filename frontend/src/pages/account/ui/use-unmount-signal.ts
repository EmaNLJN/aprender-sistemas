import { useCallback, useEffect, useRef } from 'react';

const useUnmountSignal = () => {
  const controllerRef = useRef(new AbortController());
  useEffect(() => {
    const controller = new AbortController();
    controllerRef.current = controller;
    return () => controller.abort();
  }, []);
  return useCallback(() => controllerRef.current.signal, []);
};

export default useUnmountSignal;
