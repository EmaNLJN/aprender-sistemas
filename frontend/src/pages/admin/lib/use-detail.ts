import { useCallback, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';

interface Opened<T> {
  readonly item: T;
  readonly opener: HTMLButtonElement;
}

export interface Detail<T> {
  readonly opened: T | null;
  open(item: T, opener: HTMLButtonElement): void;
  close(): void;
}

// A detail in place of its list, which stays mounted and hidden.
const useDetail = <T>(titleRef: RefObject<HTMLElement | null>): Detail<T> => {
  const [opened, setOpened] = useState<Opened<T> | null>(null);
  const open = useCallback((item: T, opener: HTMLButtonElement) => setOpened({ item, opener }), []);
  const close = (): void => {
    const opener = opened?.opener;
    // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- the list has to be shown before its button takes the focus
    flushSync(() => setOpened(null));
    if (opener?.isConnected === true) opener.focus();
    else titleRef.current?.focus();
  };
  return { opened: opened?.item ?? null, open, close };
};

export default useDetail;
