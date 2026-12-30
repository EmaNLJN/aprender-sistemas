import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import Suggestions from './Suggestions';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');

async function tap(user: ReturnType<typeof userEvent.setup>, ...names: string[]) {
  for (const name of names) await user.click(press(name));
}

describe('Suggestions', () => {
  it('offers what hangs from the last letter', async () => {
    const user = userEvent.setup();
    render(<Suggestions />);
    expect(status()).toHaveTextContent(
      'Todavía no hay nada escrito: puede ofrecer 5, tan, taza, te, tela y tele.',
    );
    await tap(user, 't', 'e');
    expect(status()).toHaveTextContent('Con «te» puede ofrecer 3: te, tela y tele.');
    await tap(user, 'l', 'a');
    expect(status()).toHaveTextContent('Con «tela» puede ofrecer 1: tela.');
    await tap(user, 'borrar', 'borrar', 'borrar', 'a');

    expect(status()).toHaveTextContent('Con «ta» puede ofrecer 2: tan y taza.');
  });

  it('does not write a letter that leads nowhere', async () => {
    const user = userEvent.setup();
    render(<Suggestions />);
    await tap(user, 'l');
    expect(status()).toHaveTextContent('Ninguna palabra empieza con «l»: no hay camino por ahí.');
    await tap(user, 'borrar');

    expect(status()).toHaveTextContent('No hay nada para borrar.');
  });
});
