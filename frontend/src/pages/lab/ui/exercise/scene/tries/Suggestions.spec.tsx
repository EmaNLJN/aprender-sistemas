import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { status, tap } from '../playing';
import Suggestions from './Suggestions';

describe('Suggestions', () => {
  it('offers what hangs from the last letter', async () => {
    const user = userEvent.setup();
    render(<Suggestions />);
    expect(status()).toHaveTextContent(
      'Todavía no hay nada escrito. Puede ofrecer 5: tarta, taza, tela, telar y tele.',
    );
    await tap(user, 't', 'e');
    expect(status()).toHaveTextContent('Con «te» puede ofrecer 3: tela, telar y tele.');
    await tap(user, 'l', 'a');
    expect(status()).toHaveTextContent('Con «tela» puede ofrecer 2: tela y telar.');
    await tap(user, 'borrar', 'borrar', 'borrar', 'a');

    expect(status()).toHaveTextContent('Con «ta» puede ofrecer 2: tarta y taza.');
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
