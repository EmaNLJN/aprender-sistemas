import { render } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { Exercise } from '../../../../entities/exercise';
import ExerciseView from './ExerciseView';

const essential = {
  id: 'rust-138',
  language: 'rust',
  stage: 50,
  level: 'essentials',
  topic: 'Tema esencial',
  kind: 'completar',
  title: 'Uno',
  objective: 'Objetivo',
} as unknown as Exercise;

describe('ExerciseView', () => {
  it.each([
    ['rust-essentials-loops', 'RUST / Esenciales / Tema esencial / CONSTRUÍ UNA SOLUCIÓN'],
    ['rust-essentials-diy-lists', 'RUST / Construilo vos / Tema esencial / CONSTRUÍ UNA SOLUCIÓN'],
  ])('names the section of %s above the title', (topicId, eyebrow) => {
    const { container } = render(
      <ExerciseView
        exercise={{ ...essential, topicId }}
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

    expect(container.querySelector('.lab-exercise-heading .eyebrow')).toHaveTextContent(eyebrow);
  });
});
