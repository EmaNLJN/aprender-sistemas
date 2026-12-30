import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Exercise } from '../../../../entities/exercise';
import ChallengeBrief from './ChallengeBrief';

const exercise = {
  why: 'Llegan teclas.\nLa primera regla.\nLa segunda regla.',
  instructions: ['Entre 0 y 100 teclas.'],
  tests: [1, 2, 3, 4].map((number) => ({ id: `t${number}`, why: `Entra ${number}.` })),
} as unknown as Exercise;

describe('ChallengeBrief', () => {
  it('states the rules, three examples and the constraints, and no other case', () => {
    render(<ChallengeBrief exercise={exercise} />);
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'La primera regla.',
      'La segunda regla.',
      'Entra 1.',
      'Entra 2.',
      'Entra 3.',
      'Entre 0 y 100 teclas.',
    ]);
    expect(screen.getByText('Llegan teclas.')).toBeVisible();
  });
});
