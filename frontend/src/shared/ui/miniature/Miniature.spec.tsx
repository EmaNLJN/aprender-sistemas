import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Miniature, PAINT, type Scene } from '.';

const tower: Scene = (stage) => {
  stage.box([0, 0, 0], [1, 1, 3], PAINT.rose);
  stage.sign('left', [0.5, 1, 1], '45', 0.5);
};

const miniature = (label?: string) => (
  <Miniature scene={tower} origin={[50, 50]} unit={10} viewBox="0 0 100 100" label={label} />
);

describe('a miniature', () => {
  it('is an image with a name when it says something', () => {
    render(miniature('Una torre con el número 45'));

    expect(screen.getByRole('img', { name: 'Una torre con el número 45' })).toBeInTheDocument();
  });

  it('is hidden from the readers when it only decorates', () => {
    const { container } = render(miniature());

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('draws the shapes of its scene', () => {
    const { container } = render(miniature('Una torre'));

    expect(container.querySelectorAll('path')).toHaveLength(3);
    expect(container.querySelector('text')).toHaveTextContent('45');
  });
});
