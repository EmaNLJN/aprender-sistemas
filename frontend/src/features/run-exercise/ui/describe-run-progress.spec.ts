import { describe, expect, it } from 'vitest';
import { describeRunProgress } from './describe-run-progress';

describe('describeRunProgress, the copy of the wait (Q3, FR-036 and FR-039)', () => {
  it('shows the line of today without progress and announces nothing yet', () => {
    expect(describeRunProgress(null)).toEqual({
      line: 'Ejecutando código real…',
      announcement: '',
      delayNotice: null,
    });
  });

  it('shows the queue place in the line and not in the announcement', () => {
    const first = describeRunProgress({ phase: { kind: 'queued', position: 3 }, delayed: false });
    const later = describeRunProgress({ phase: { kind: 'queued', position: 1 }, delayed: false });

    expect(first.line).toBe('En la fila del taller: sos el número 3.');
    expect(later.line).toBe('En la fila del taller: sos el número 1.');
    expect(first.announcement).toBe('En la fila del taller.');
    expect(later.announcement).toBe(first.announcement);
  });

  it('says when it tries again while it waits its turn', () => {
    expect(
      describeRunProgress({ phase: { kind: 'waiting-turn', retryInSeconds: 4 }, delayed: false }),
    ).toEqual({
      line: 'Esperando turno para ejecutar: vuelvo a intentar en 4 s.',
      announcement: 'Esperando turno para ejecutar.',
      delayNotice: null,
    });
  });

  it('adds the delay notice to the state that shows', () => {
    expect(describeRunProgress({ phase: { kind: 'running' }, delayed: true })).toEqual({
      line: 'Ejecutando código real…',
      announcement: 'Ejecutando código real…',
      delayNotice:
        'Está tardando más de lo habitual. Podés seguir esperando o cancelar; tu código sigue guardado.',
    });
  });
});
