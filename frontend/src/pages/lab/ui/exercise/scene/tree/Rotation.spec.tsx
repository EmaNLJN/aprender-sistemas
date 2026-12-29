import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import Rotation from './Rotation';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const listed = () => screen.getAllByRole('listitem').map((item) => item.textContent);

const ROTATE = 'Rotar a la derecha';

describe('Rotation', () => {
  it('raises the child on the left, and gives its right one to the root', async () => {
    const user = userEvent.setup();
    render(<Rotation />);
    expect(listed()).toEqual(['forma: 8(4(2,6),9)', 'en orden: 2 4 6 8 9']);
    await user.click(press(ROTATE));

    expect(status()).toHaveTextContent(
      'Subió el 4, y el 8 bajó a su derecha. El 6, que estaba a la derecha del 4, ahora está a la izquierda del 8.',
    );
    expect(listed()).toEqual(['forma: 4(2,8(6,9))', 'en orden: 2 4 6 8 9']);
  });

  it('has nobody to change sides when the child had nobody on its right', async () => {
    const user = userEvent.setup();
    render(<Rotation />);
    await user.click(press('8(4(2,-),9)'));
    expect(status()).toHaveTextContent('El árbol es 8(4(2,-),9). El 8 está arriba de todo.');
    expect(press('8(4(2,-),9)')).toHaveAttribute('aria-pressed', 'true');
    await user.click(press(ROTATE));

    expect(status()).toHaveTextContent('Subió el 4, y el 8 bajó a su derecha.');
    expect(status()).not.toHaveTextContent('ahora está');
    expect(listed()[0]).toBe('forma: 4(2,8(-,9))');
  });

  it('stays the same when there is nobody on the left', async () => {
    const user = userEvent.setup();
    render(<Rotation />);
    for (let turn = 0; turn < 3; turn += 1) await user.click(press(ROTATE));

    expect(status()).toHaveTextContent(
      'El 2 no tiene a nadie a la izquierda: el árbol queda igual.',
    );
    expect(listed()).toEqual(['forma: 2(-,4(-,8(6,9)))', 'en orden: 2 4 6 8 9']);
  });
});
