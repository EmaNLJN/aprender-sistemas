import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Exercise } from '../../../../entities/exercise';
import TopicGrid from './TopicGrid';

const exercises = [
  {
    id: 'rust-138',
    topicId: 'e',
    topic: 'Tema esencial',
    stage: 50,
    level: 'essentials',
    title: 'Uno',
  },
  { id: 'rust-01', topicId: 'b', topic: 'Expresiones', stage: 1, title: 'Dos' },
] as unknown as Exercise[];

describe('TopicGrid', () => {
  it('numbers the Essentials topic 01 with its level, and keeps the stage of the others', () => {
    render(
      <TopicGrid
        exercises={exercises}
        visible={exercises}
        records={{}}
        now={0}
        selectedId={null}
        dueOnly={false}
        onOpen={vi.fn()}
        onClear={vi.fn()}
      />,
    );
    const cards = screen.getAllByRole('article');

    expect(cards[0]?.querySelector('.topic-index')).toHaveTextContent('01');
    expect(cards[0]?.querySelector('.topic-level')).toHaveTextContent('Esenciales');
    expect(cards[1]?.querySelector('.topic-index')).toHaveTextContent('01');
    expect(cards[1]?.querySelector('.topic-level')).toHaveTextContent('Inicial');
    expect(screen.getByRole('button', { name: 'Uno' })).toHaveTextContent('138');
  });
});
