import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { Exercise } from '../../../../../entities/exercise';
import TicketWalk from './TicketWalk';
import { ticketPuzzleOf } from './ticket-puzzle';

const exerciseWith = (id: string, expression: string) =>
  ({ id, tests: [{ id: 't1', expression }] }) as unknown as Exercise;

const RUST = exerciseWith('rust-162', 'dijeron_no(&[31, 8, 45, 12], 45) == 2');
const GO = exerciseWith('go-162', 'EnVano([]int{31, 8, 45, 12}, 12) == 3');

const renderWalk = (exercise: Exercise) =>
  render(<TicketWalk puzzle={ticketPuzzleOf(exercise)!} />);

describe('TicketWalk', () => {
  it('asks one tower at a time until the ticket is found', async () => {
    const user = userEvent.setup();
    const { container } = renderWalk(RUST);
    const sign = screen.getByRole('status');
    expect(sign).toHaveTextContent('cuenta vale 0');

    await user.click(screen.getByRole('button', { name: 'Preguntar' }));
    expect(sign).toHaveTextContent('cuenta vale 1');
    expect(container.querySelectorAll('.exercise-bubble')).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: 'Preguntar' }));
    expect(sign).toHaveTextContent('cuenta vale 2');
    expect(container.querySelector('.exercise-lit-door')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Preguntar' }));
    expect(sign).toHaveTextContent('Lo encontraste: cuenta vale 2');
    expect(container).toHaveTextContent('¡Yo!');
    expect(container.querySelector('.exercise-lit-door')).not.toBeNull();
  });

  it('starts over after finding it', async () => {
    const user = userEvent.setup();
    const { container } = renderWalk(RUST);
    for (let ask = 0; ask < 3; ask += 1)
      await user.click(screen.getByRole('button', { name: 'Preguntar' }));

    await user.click(screen.getByRole('button', { name: 'Otra vez' }));

    expect(screen.getByRole('status')).toHaveTextContent('cuenta vale 0');
    expect(container.querySelectorAll('.exercise-bubble')).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Preguntar' })).toBeInTheDocument();
  });

  it('opens drawers with the numbers and words of the Go exercise', async () => {
    const user = userEvent.setup();
    renderWalk(GO);
    for (let opened = 0; opened < 4; opened += 1)
      await user.click(screen.getByRole('button', { name: 'Abrir cajón' }));

    expect(screen.getByRole('status')).toHaveTextContent('La encontraste: abiertos vale 3');
  });

  it('is only the picture of the ticket exercises', () => {
    expect(ticketPuzzleOf(exerciseWith('rust-02', 'f(&[1, 2], 2) == 1'))).toBeNull();
  });
});
