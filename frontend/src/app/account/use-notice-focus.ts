import { useEffect } from 'react';

// A notice can leave with the focus in it, by its own button or by itself. The focus goes on to the
// notice that stays or to the content, never back to the top of the document.
function useNoticeFocus(host: HTMLElement): void {
  useEffect(() => {
    let held: Element | null = null;
    const hold = (event: FocusEvent): void => {
      held = event.target as Element;
    };
    // The browser also says «focusout» of a button on its way out: only one that stays was left.
    const release = ({ target }: FocusEvent): void => {
      queueMicrotask(() => {
        if (held === target && held?.isConnected === true && document.activeElement !== held)
          held = null;
      });
    };
    const passOn = new MutationObserver(() => {
      if (held === null || held.isConnected) return;
      held = null;
      if (document.activeElement !== document.body) return;
      const next = host.querySelector<HTMLElement>('.sync-notice button');
      (next ?? document.getElementById('main'))?.focus({ preventScroll: true });
    });
    host.addEventListener('focusin', hold);
    host.addEventListener('focusout', release);
    passOn.observe(host, { childList: true, subtree: true });
    return () => {
      host.removeEventListener('focusin', hold);
      host.removeEventListener('focusout', release);
      passOn.disconnect();
    };
  }, [host]);
}

export default useNoticeFocus;
