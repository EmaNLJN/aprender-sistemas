import { act, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { createStore } from 'zustand/vanilla';
import type { Exercise } from '../../../../entities/exercise';
import {
  type ApiRunProgress,
  type ExerciseRunner,
  type RunState,
} from '../../../../features/run-exercise';
import Review from './Review';

const exercise = {
  id: 'rust-01',
  language: 'rust',
  starter: 'fn inicio() {}',
  tests: [{ id: 't1', label: 'Caso uno', expression: 'true', why: 'Porque.', failure: 'Falla.' }],
  review: { success: 'Bien.', pitfall: 'Cuidado.' },
} as unknown as Exercise;
const DELAY =
  'Está tardando más de lo habitual. Podés seguir esperando o cancelar; tu código sigue guardado.';

function runningState(progress: ApiRunProgress | null): RunState<ApiRunProgress> {
  return { status: 'running', exerciseId: 'rust-01', progress };
}

function renderRunning() {
  const state = createStore<RunState<ApiRunProgress>>(() => runningState(null));
  const cancel = vi.fn();
  const runner = { state, cancel } as unknown as ExerciseRunner<ApiRunProgress>;
  render(
    <Review
      exercise={exercise}
      record={{}}
      running
      runner={runner}
      onVariant={vi.fn()}
      onPhase={vi.fn()}
    />,
  );
  const report = (progress: ApiRunProgress) =>
    act(() => state.setState(runningState(progress), true));
  return {
    state,
    cancel,
    report,
    line: () => document.getElementById('lab-run-line')!,
    announcement: () => document.getElementById('lab-run-announcement')!,
    delay: () => document.getElementById('lab-run-delay')!,
    button: () => screen.getByRole('button', { name: 'Cancelar ejecución' }),
  };
}

describe('the review while a run waits (A4 FR-036 and FR-039)', () => {
  it('starts with the line, the announcement and a hidden delay notice', () => {
    const view = renderRunning();

    expect(view.line()).toHaveTextContent('Ejecutando código real…');
    expect(view.line()).toHaveAttribute('aria-live', 'off');
    expect(view.announcement()).toBeEmptyDOMElement();
    expect(view.announcement()).toHaveClass('sr-only');
    expect(view.delay()).not.toBeVisible();
    expect(view.delay()).toHaveClass('coach-callout');
  });

  it('announces the run once the server says that it runs', () => {
    const view = renderRunning();

    view.report({ phase: { kind: 'running' }, delayed: false });

    expect(view.announcement()).toHaveTextContent('Ejecutando código real…');
  });

  it('a new place in the queue changes the line, not the announcement nor the button', () => {
    const view = renderRunning();
    view.report({ phase: { kind: 'queued', position: 3 }, delayed: false });
    const announced = view.announcement().firstChild;
    const button = view.button();
    button.focus();

    view.report({ phase: { kind: 'queued', position: 1 }, delayed: false });

    expect(view.line()).toHaveTextContent('En la fila del taller: sos el número 1.');
    expect(view.announcement()).toHaveTextContent('En la fila del taller.');
    expect(view.announcement().firstChild).toBe(announced);
    expect(view.button()).toBe(button);
    expect(button).toHaveFocus();
  });

  it('adds the delay notice in the same node and keeps the cancel button', async () => {
    const user = userEvent.setup();
    const view = renderRunning();
    const delay = view.delay();

    view.report({ phase: { kind: 'running' }, delayed: true });
    await user.click(view.button());

    expect(view.delay()).toBe(delay);
    expect(delay).toHaveTextContent(DELAY);
    expect(delay).toBeVisible();
    expect(view.cancel).toHaveBeenCalledTimes(1);
  });

  it('says when it will try again while it waits its turn', () => {
    const view = renderRunning();

    view.report({ phase: { kind: 'waiting-turn', retryInSeconds: 3 }, delayed: false });

    expect(view.line()).toHaveTextContent(
      'Esperando turno para ejecutar: vuelvo a intentar en 3 s.',
    );
    expect(view.announcement()).toHaveTextContent('Esperando turno para ejecutar.');
  });
});
