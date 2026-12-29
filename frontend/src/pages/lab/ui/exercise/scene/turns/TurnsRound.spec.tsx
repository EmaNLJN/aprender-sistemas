import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import TurnsRound from './TurnsRound';
import { GO_ROUND, RUST_ROUND } from './turns-round';

const press = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const programs = () => screen.getAllByRole('listitem').map((note) => note.textContent);

const TICK = 'Suena el reloj';
const ASK = 'El que corre pide una tecla';
const KEY = 'Llega una tecla';

describe('TurnsRound', () => {
  it('gives the turn to the next one each time the clock rings', async () => {
    const user = userEvent.setup();
    render(<TurnsRound words={RUST_ROUND} />);
    expect(programs()).toEqual(['0: corriendo', '1: listo', '2: listo', '3: listo']);

    await user.click(press(TICK));
    expect(status()).toHaveTextContent(
      'Sonó el reloj: al 0 se le terminó el turno, y le toca al 1.',
    );
    for (let tick = 0; tick < 3; tick += 1) await user.click(press(TICK));

    expect(programs()[0]).toBe('0: corriendo');
  });

  it('skips the ones that wait for a key', async () => {
    const user = userEvent.setup();
    render(<TurnsRound words={RUST_ROUND} />);
    await user.click(press(ASK));
    expect(status()).toHaveTextContent('El 0 pidió una tecla y se puso a esperar. Le toca al 1.');
    for (let tick = 0; tick < 3; tick += 1) await user.click(press(TICK));

    expect(programs()).toEqual(['0: esperando', '1: corriendo', '2: listo', '3: listo']);
  });

  it('leaves ready, and not running, the one whose key arrived', async () => {
    const user = userEvent.setup();
    render(<TurnsRound words={RUST_ROUND} />);
    await user.click(press(KEY));
    expect(status()).toHaveTextContent('Nadie esperaba una tecla.');
    await user.click(press(ASK));
    await user.click(press(KEY));

    expect(status()).toHaveTextContent(
      'Llegó la tecla del 0: queda listo. Sólo le falta que le toque.',
    );
    expect(programs()).toEqual(['0: listo', '1: corriendo', '2: listo', '3: listo']);
  });

  it('sleeps when nobody is ready, and wakes up with the key of the one that asked first', async () => {
    const user = userEvent.setup();
    render(<TurnsRound words={RUST_ROUND} />);
    await user.click(press(TICK));
    for (let program = 0; program < 4; program += 1) await user.click(press(ASK));
    expect(status()).toHaveTextContent('No queda ninguno listo: el procesador duerme.');
    expect(programs().every((program) => program?.endsWith('esperando'))).toBe(true);

    await user.click(press(TICK));
    expect(status()).toHaveTextContent('Sonó el reloj, y no hay ninguno listo: sigue durmiendo.');

    await user.click(press(KEY));
    expect(status()).toHaveTextContent(
      'Llegó la tecla del 1: queda listo y, como no corre nadie, le toca.',
    );
    expect(programs()[1]).toBe('1: corriendo');
  });

  it('keeps the turn of the only one that is ready', async () => {
    const user = userEvent.setup();
    render(<TurnsRound words={RUST_ROUND} />);
    for (let program = 0; program < 3; program += 1) await user.click(press(ASK));
    await user.click(press(TICK));

    expect(status()).toHaveTextContent('Sonó el reloj: no hay otro listo, así que sigue el 3.');
  });

  it('waits for a file in Go', async () => {
    const user = userEvent.setup();
    render(<TurnsRound words={GO_ROUND} />);
    await user.click(press('El que corre pide un archivo'));
    await user.click(press('Llega un archivo'));

    expect(status()).toHaveTextContent('Llegó el archivo del 0: queda listo.');
  });
});
