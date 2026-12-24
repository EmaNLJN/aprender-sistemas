import type { ApiRunProgress } from '../api/run-progress';

export const DELAY_NOTICE =
  'Está tardando más de lo habitual. Podés seguir esperando o cancelar; tu código sigue guardado.';

export interface RunProgressCopy {
  readonly line: string;
  readonly announcement: string;
  readonly delayNotice: string | null;
}

const RUNNING = 'Ejecutando código real…';

function phaseCopy(progress: ApiRunProgress | null): Omit<RunProgressCopy, 'delayNotice'> {
  if (progress === null) return { line: RUNNING, announcement: '' };
  const { phase } = progress;
  if (phase.kind === 'queued')
    return {
      line: `En la fila del taller: sos el número ${phase.position}.`,
      announcement: 'En la fila del taller.',
    };
  if (phase.kind === 'waiting-turn')
    return {
      line: `Esperando turno para ejecutar: vuelvo a intentar en ${phase.retryInSeconds} s.`,
      announcement: 'Esperando turno para ejecutar.',
    };
  return { line: RUNNING, announcement: RUNNING };
}

export function describeRunProgress(progress: ApiRunProgress | null): RunProgressCopy {
  return { ...phaseCopy(progress), delayNotice: progress?.delayed === true ? DELAY_NOTICE : null };
}
