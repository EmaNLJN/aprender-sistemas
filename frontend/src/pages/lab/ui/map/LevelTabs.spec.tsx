import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Exercise } from '../../../../entities/exercise';
import LevelTabs from './LevelTabs';

const exercises = [
  { id: 'rust-138', stage: 50, level: 'essentials' },
  { id: 'rust-139', stage: 50, level: 'essentials' },
  { id: 'rust-01', stage: 1 },
] as unknown as Exercise[];

describe('LevelTabs', () => {
  it('offers Essentials first, before Inicial, with its count and its subtitle', () => {
    render(<LevelTabs exercises={exercises} level="all" onLevel={vi.fn()} />);
    const group = screen.getByRole('group', { name: 'Nivel de aprendizaje' });
    const names = within(group)
      .getAllByRole('button')
      .map((button) => button.querySelector('strong')?.firstChild?.textContent);

    expect(names).toEqual([
      'Todos los niveles',
      'Esenciales',
      'Inicial',
      'Intermedio',
      'Avanzado',
      'Experto',
    ]);
    const essentials = within(group).getByRole('button', { name: /^Esenciales/ });
    expect(essentials).toHaveTextContent('Esenciales2Tus primeros pasos');
    expect(essentials).toHaveAttribute('aria-pressed', 'false');
  });
});
