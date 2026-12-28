import { useCallback, useEffect, useState } from 'react';

export type AdminCode = typeof import('../../pages/admin');
export type LoadAdminCode = () => Promise<AdminCode>;

interface ReadyCode {
  readonly kind: 'ready';
  readonly code: AdminCode;
}

type Download =
  // The server answers: it has another version of the workshop, without this file.
  { readonly kind: 'gone' } | { readonly kind: 'unreachable' } | ReadyCode;

interface Arrival {
  // False when the person moved on while it was on its way.
  readonly takesFocus: boolean;
}

export type AdminCodeState = { readonly kind: 'loading' } | (Download & Arrival);

let arrived: AdminCode | null = null;

const importAdminCode: LoadAdminCode = () => import('../../pages/admin');

function serverAnswers(): Promise<boolean> {
  return window.fetch('/', { method: 'HEAD', cache: 'no-store' }).then(
    (response) => response.ok,
    () => false,
  );
}

// Some browsers remember a module that failed and never ask for it again, so nothing is asked
// for until the server answers.
async function download(load: LoadAdminCode): Promise<Download> {
  if (!(await serverAnswers())) return { kind: 'unreachable' };
  try {
    return { kind: 'ready', code: await load() };
  } catch (error) {
    console.error('No se pudo abrir la administración.', error);
    return { kind: (await serverAnswers()) ? 'gone' : 'unreachable' };
  }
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
    void download(load).then((result) => {
      if (result.kind === 'ready') arrived = result.code;
      if (current) setState({ ...result, takesFocus: focusIsInMain() });
    });
    return () => {
      current = false;
    };
  }, [pending, load]);

  const retry = useCallback(() => setState({ kind: 'loading' }), []);
  return { state, retry };
};

export default useAdminCode;
