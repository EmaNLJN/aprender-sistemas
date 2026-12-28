import { useCallback, useEffect, useState } from 'react';

export type AdminCode = typeof import('../../pages/admin');
export type LoadAdminCode = () => Promise<AdminCode>;

interface Arrival {
  // False when the person moved on while it was on its way.
  readonly takesFocus: boolean;
}

export type AdminCodeState =
  | { readonly kind: 'loading' }
  // The server answers: it has another version of the workshop, without this file.
  | (Arrival & { readonly kind: 'gone' })
  | (Arrival & { readonly kind: 'unreachable' })
  | (Arrival & { readonly kind: 'ready'; readonly code: AdminCode });

let arrived: AdminCode | null = null;

const importAdminCode: LoadAdminCode = () => import('../../pages/admin');

function serverAnswers(): Promise<boolean> {
  return window.fetch('/', { method: 'HEAD', cache: 'no-store' }).then(
    (response) => response.ok,
    () => false,
  );
}

function focusIsInMain(): boolean {
  const { activeElement, body } = document;
  return activeElement === body || activeElement?.closest('#main') != null;
}

const useAdminCode = (wanted: boolean, load: LoadAdminCode = importAdminCode) => {
  const [state, setState] = useState<AdminCodeState>(() =>
    arrived === null ? { kind: 'loading' } : { kind: 'ready', code: arrived, takesFocus: true },
  );
  const pending = wanted && state.kind === 'loading';

  useEffect(() => {
    if (!pending) return;
    let current = true;
    const settle = (next: (arrival: Arrival) => AdminCodeState): void => {
      if (current) setState(next({ takesFocus: focusIsInMain() }));
    };
    load().then(
      (code) => {
        arrived = code;
        settle((arrival) => ({ ...arrival, kind: 'ready', code }));
      },
      async (error: unknown) => {
        console.error('No se pudo abrir la administración.', error);
        const kind = (await serverAnswers()) ? 'gone' : 'unreachable';
        settle((arrival) => ({ ...arrival, kind }));
      },
    );
    return () => {
      current = false;
    };
  }, [pending, load]);

  const retry = useCallback(() => setState({ kind: 'loading' }), []);
  return { state, retry };
};

export default useAdminCode;
