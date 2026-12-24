import { useEffect, useLayoutEffect, useRef, type FocusEvent, type RefObject } from 'react';

function canKeepFocus(element: Element): boolean {
  return element.isConnected && !element.matches(':disabled');
}

const useListFocus = (titleRef: RefObject<HTMLElement | null>, returns: number) => {
  const focusedRef = useRef<Element | null>(null);

  useLayoutEffect(() => {
    const focused = focusedRef.current;
    if (focused === null || canKeepFocus(focused)) return;
    focusedRef.current = null;
    titleRef.current?.focus();
  });

  useEffect(() => {
    if (returns > 0 && document.activeElement === document.body) titleRef.current?.focus();
  }, [returns, titleRef]);

  return {
    onFocus: (event: FocusEvent) => {
      focusedRef.current = event.target;
    },
    onBlur: (event: FocusEvent) => {
      if (canKeepFocus(event.target)) focusedRef.current = null;
    },
  };
};

export default useListFocus;
