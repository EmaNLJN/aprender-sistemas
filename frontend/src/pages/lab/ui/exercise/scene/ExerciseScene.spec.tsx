import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import curriculum from '../../../../../../../build/curriculum.json';
import type { Exercise } from '../../../../../entities/exercise';
import ExerciseScene from './ExerciseScene';
import { playgroundOf } from './playground';

const EXERCISES = [
  ...curriculum.essentials.rust,
  ...curriculum.essentials.go,
] as unknown as Exercise[];
const exerciseOf = (id: string) => EXERCISES.find((exercise) => exercise.id === id)!;

const sceneOf = (id: string) => (
  <ExerciseScene exercise={exerciseOf(id)} solved={false}>
    <p>Volver</p>
  </ExerciseScene>
);

// From the gates to the scheduler: the eight topics of the kernel.
const KERNEL_TOPICS = [
  'gates',
  'tiny-machine',
  'screen-and-keys',
  'rings',
  'interrupts',
  'paging',
  'system-calls',
  'scheduling',
];

describe('ExerciseScene', () => {
  it.each(
    KERNEL_TOPICS.flatMap((topic) => [
      `rust-essentials-diy-${topic}`,
      `go-essentials-diy-${topic}`,
    ]),
  )('has something to play with in one exercise of %s', (topicId) => {
    const playable = EXERCISES.filter((exercise) => exercise.topicId === topicId).filter(
      playgroundOf,
    );

    expect(playable).toHaveLength(1);
  });

  it('shows only the picture of the topic in the others', () => {
    render(sceneOf('rust-244'));

    expect(screen.queryByRole('status')).toBeNull();
  });
});
