import { render } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { labStore, type Exercise } from '../../../../entities/exercise';
import ExerciseView from './ExerciseView';

const essential = {
  id: 'rust-138',
  language: 'rust',
  stage: 50,
  level: 'essentials',
  topicId: 'essentials-diy-lists',
  topic: 'Tema esencial',
  kind: 'completar',
  title: 'Uno',
  objective: 'Objetivo',
  starter: 'fn uno() {}',
  tests: [{ id: 't1' }],
} as unknown as Exercise;

const storedProgress = (records: object) =>
  vi
    .spyOn(labStore, 'getProgress')
    .mockReturnValue({ records } as unknown as ReturnType<typeof labStore.getProgress>);

const renderView = () =>
  render(
    <ExerciseView
      exercise={essential}
      context={null}
      typeLabel=""
      backLabel="Volver al mapa"
      position={1}
      total={2}
      phase="learn"
      headingRef={createRef()}
      tabButtonsRef={{ current: {} }}
      onBack={vi.fn()}
      onStep={vi.fn()}
      onPhase={vi.fn()}
    >
      {null}
    </ExerciseView>,
  );

const sky = (container: HTMLElement) =>
  container.querySelector('.exercise-scene')!.getAttribute('data-sky');

describe('ExerciseView', () => {
  it('names the Essentials level above the title', () => {
    storedProgress({});
    const { container } = renderView();

    expect(container.querySelector('.exercise-kicker')).toHaveTextContent(
      'Rust / Esenciales / Tema esencial / Construí una solución',
    );
  });

  it('turns the sky of the scene to day blue once every test passes', () => {
    storedProgress({});
    const before = renderView();
    expect(sky(before.container)).not.toBe('blue');
    before.unmount();

    storedProgress({
      'rust-138': {
        draft: 'fn uno() {}',
        result: { code: 'fn uno() {}', success: true, tests: [{ id: 't1', passed: true }] },
      },
    });

    expect(sky(renderView().container)).toBe('blue');
  });
});
