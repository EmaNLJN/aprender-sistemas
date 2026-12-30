import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import SharedLetters from './SharedLetters';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const listed = () => screen.getAllByRole('listitem').map((item) => item.textContent);

async function tap(user: ReturnType<typeof userEvent.setup>, ...names: string[]) {
  for (const name of names) await user.click(press(name));
}

describe('SharedLetters', () => {
  it('writes the beginning only once', async () => {
    const user = userEvent.setup();
    render(<SharedLetters />);
    await tap(user, 'mar');
    expect(status()).toHaveTextContent('«mar» no comparte nada: agrega sus 3 letras.');
    await tap(user, 'mapa');
    expect(status()).toHaveTextContent('«mapa» comparte «ma»: agrega 2 letras.');
    expect(
      screen.getByText(/^El árbol tiene 5 letras\. Sueltas, las palabras suman 7\./),
    ).toBeInTheDocument();
    await tap(user, 'mapas');

    expect(status()).toHaveTextContent('«mapas» comparte «mapa»: agrega 1 letra.');
    expect(listed()).toEqual(['guardadas: mapa mapas mar']);
  });

  it('adds nothing when it was already written inside another one', async () => {
    const user = userEvent.setup();
    render(<SharedLetters />);
    await tap(user, 'mapas', 'mapa');
    expect(status()).toHaveTextContent('«mapa» comparte «mapa»: no agrega ninguna letra.');
    await tap(user, 'mapa');
    expect(status()).toHaveTextContent('«mapa» ya está guardada.');
    await tap(user, 'Empezar de nuevo');

    expect(listed()).toEqual(['guardadas: ninguna']);
  });
});
