import { useLayoutEffect, useRef, type FocusEvent } from 'react';

const SECTION = '.admin-section';
const SECTION_TITLE = 'h3[tabindex="-1"]';

function canKeepFocus(element: Element): boolean {
  return element.isConnected && !element.matches(':disabled');
}

const useListFocus = () => {
  const listRef = useRef<HTMLDivElement>(null);
  const focusedRef = useRef<Element | null>(null);

  useLayoutEffect(() => {
    const focused = focusedRef.current;
    if (focused === null || canKeepFocus(focused)) return;
    focusedRef.current = null;
    const section = listRef.current?.parentElement?.closest(SECTION);
    section?.querySelector<HTMLElement>(SECTION_TITLE)?.focus();
  });

  return {
    ref: listRef,
    onFocus: (event: FocusEvent) => {
      focusedRef.current = event.target;
    },
    onBlur: (event: FocusEvent) => {
      if (canKeepFocus(event.target)) focusedRef.current = null;
    },
  };
};

export default useListFocus;
