import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Exercise } from '../../../../entities/exercise';
import type { LabRecords } from '../../model/map-selectors';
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
  {
    id: 'rust-158',
    topicId: 'rust-essentials-diy-lists',
    topic: 'DIY · Listas',
    stage: 54,
    level: 'essentials',
    title: 'Tres',
  },
  { id: 'rust-01', topicId: 'b', topic: 'Expresiones', stage: 1, title: 'Dos' },
] as unknown as Exercise[];

describe('TopicGrid', () => {
  it('numbers the Essentials and the DIY topics from 01, and keeps the stage of the others', () => {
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
        onSurprise={vi.fn()}
      />,
    );
    const cards = screen.getAllByRole('article');

    expect(cards[0]?.querySelector('.lab-map-topic-number')).toHaveTextContent('01');
    expect(cards[0]?.querySelector('.lab-map-topic-level')).toHaveTextContent('Esenciales');
    expect(cards[1]?.querySelector('.lab-map-topic-number')).toHaveTextContent('01');
    expect(cards[1]?.querySelector('.lab-map-topic-level')).toHaveTextContent('Construilo vos');
    expect(cards[2]?.querySelector('.lab-map-topic-number')).toHaveTextContent('01');
    expect(cards[2]?.querySelector('.lab-map-topic-level')).toHaveTextContent('Inicial');
    expect(screen.getByRole('button', { name: 'Uno' })).toHaveTextContent('01');
  });

  it('counts the exercises of a topic, and the solved ones once there is progress', () => {
    render(
      <TopicGrid
        exercises={exercises}
        visible={exercises}
        records={{ 'rust-01': { solvedAt: 1 } } as unknown as LabRecords}
        now={0}
        selectedId={null}
        dueOnly={false}
        onOpen={vi.fn()}
        onClear={vi.fn()}
        onSurprise={vi.fn()}
      />,
    );
    const [untouched, , started] = screen.getAllByRole('article');

    expect(untouched).toHaveTextContent('1 ejercicio');
    expect(started).toHaveTextContent('1 de 1');
  });

  it('offers a surprise, also when no topic matches', async () => {
    const onSurprise = vi.fn();
    render(
      <TopicGrid
        exercises={exercises}
        visible={[]}
        records={{}}
        now={0}
        selectedId={null}
        dueOnly={false}
        onOpen={vi.fn()}
        onClear={vi.fn()}
        onSurprise={onSurprise}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Sorprendeme' }));

    expect(onSurprise).toHaveBeenCalledOnce();
  });
});
