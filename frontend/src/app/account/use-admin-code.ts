import { useEffect, useState } from 'react';

export type AdminCode = typeof import('../../pages/admin');
export type LoadAdminCode = () => Promise<AdminCode>;

export type AdminCodeState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'failed' }
  | { readonly kind: 'ready'; readonly code: AdminCode };

let arrived: AdminCode | null = null;

const importAdminCode: LoadAdminCode = () => import('../../pages/admin');

const useAdminCode = (wanted: boolean, load: LoadAdminCode = importAdminCode): AdminCodeState => {
  const [state, setState] = useState<AdminCodeState>(() =>
    arrived === null ? { kind: 'loading' } : { kind: 'ready', code: arrived },
  );
  const pending = wanted && state.kind === 'loading';

  useEffect(() => {
    if (!pending) return;
    let current = true;
    load().then(
      (code) => {
        arrived = code;
        if (current) setState({ kind: 'ready', code });
      },
      () => {
        if (current) setState({ kind: 'failed' });
      },
    );
    return () => {
      current = false;
    };
  }, [pending, load]);

  return state;
};

export default useAdminCode;
