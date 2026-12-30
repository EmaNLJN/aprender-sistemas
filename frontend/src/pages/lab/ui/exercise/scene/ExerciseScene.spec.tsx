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

// Every topic of the workshop that builds something from scratch.
const PLAYABLE_TOPICS = [
  'lists',
  'stacks',
  'queues',
  'hashing',
  'binary-tree',
  'search-tree',
  'balanced-trees',
  'skip-list',
  'b-tree',
  'tries',
  'merkle',
  'blockchain-trees',
  'addresses',
  'sharing',
  'linked-list',
  'pointer-tree',
  'shared-pointers',
  'gates',
  'tiny-machine',
  'screen-and-keys',
  'rings',
  'interrupts',
  'paging',
  'system-calls',
  'scheduling',
  'bits',
  'bit-tricks',
  'address-translation',
  'page-levels',
  'tlb',
  'page-faults',
  'virtual-memory',
  'page-replacement',
  'memory-allocation',
  'virtual-machines',
  'complete-mmu',
];

describe('ExerciseScene', () => {
  it.each(
    PLAYABLE_TOPICS.flatMap((topic) => [
      `rust-essentials-diy-${topic}`,
      `go-essentials-diy-${topic}`,
    ]),
  )('has something to play with in one exercise of %s', (topicId) => {
    const playable = EXERCISES.filter((exercise) => exercise.topicId === topicId).filter(
      playgroundOf,
    );

    expect(playable).toHaveLength(1);
  });

  it('shows the scene in its exercise, and only the picture of the topic in the others', async () => {
    const { rerender } = render(sceneOf('rust-283'));
    expect(await screen.findByRole('status')).toHaveTextContent('16 + 4: vale 20.');

    rerender(sceneOf('rust-284'));

    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByText('Volver')).toBeInTheDocument();
  });
});
