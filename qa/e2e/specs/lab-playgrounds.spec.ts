import { expect, test } from '../fixtures';
import { urls } from '../lib/urls';

// One exercise of each kernel topic can be played with: what to touch, and what it answers.
const PLAYGROUNDS = [
  ['rust-243', 'switch', 'Entrada a', 'nand(true, false) → true'],
  ['go-243', 'switch', 'Entrada a', 'Nand(1, 0) → 1'],
  ['rust-252', 'button', 'Hacer la orden', 'Hizo «cargar 2»: r1 vale 2.'],
  ['go-252', 'button', 'Hacer la orden', 'Hizo «traer 5»: el registro vale 8.'],
  [
    'rust-253',
    'button',
    'H',
    'En el lugar 0 quedó la H: es el 72, y el blanco, el 15. Sigue el lugar 1.',
  ],
  [
    'go-253',
    'button',
    'H',
    'En el lugar 0 quedó la H: es el 72, y blanco sobre azul, el 31. Sigue el lugar 1.',
  ],
  ['rust-258', 'button', '35', 'Un programa da la orden 35: el procesador la hace.'],
  ['go-258', 'button', 'sumar', 'Un programa da la orden «sumar»: el procesador la hace.'],
  ['rust-264', 'button', 'Anotar los números', 'Anotaste en la ficha 50, 60, 70 y 80.'],
  ['go-264', 'button', 'Seguir', 'Terminó «traer», y ahora hace «sumar».'],
  [
    'rust-268',
    'button',
    '5000',
    'Para el programa A, la casa 5000 está en su página 1, y sobran 904. Su mapa la manda al marco 2.',
  ],
  [
    'go-268',
    'button',
    'Programa B',
    'Para el programa B, la dirección 100 está en su página 0, y sobran 100. Su mapa la manda al marco 3.',
  ],
  [
    'rust-273',
    'button',
    '3 · dormir',
    'Pedido 3 con el dato 24: Some(524). Se despierta en el tic 524.',
  ],
  ['go-273', 'button', '3 · pedir memoria', 'Pedido 3 con el dato 24: 1. Hace falta 1 página.'],
  [
    'rust-279',
    'button',
    'Suena el reloj',
    'Sonó el reloj: al 0 se le terminó el turno, y le toca al 1.',
  ],
  [
    'go-278',
    'button',
    'Suena el reloj',
    'Sonó el reloj: al 0 se le terminó el turno, y le toca al 1.',
  ],
] as const;

test.describe('the scenes that can be played with', () => {
  for (const [id, role, name, answer] of PLAYGROUNDS)
    test(`${id} answers the keyboard, fits on a phone and writes nothing`, async ({
      shell,
      page,
      storage,
    }) => {
      await page.setViewportSize({ width: 360, height: 800 });
      await storage.watchWrites();
      await shell.goto(urls.exercise(id, 'learn'));
      const bench = page.locator('.exercise-bench');

      await bench.getByRole(role, { name, exact: true }).focus();
      await page.keyboard.press('Enter');

      await expect(bench.getByRole('status')).toHaveText(answer);
      const panel = await bench.boundingBox();
      expect(panel!.x).toBeGreaterThanOrEqual(0);
      expect(panel!.x + panel!.width).toBeLessThanOrEqual(360);
      expect(await bench.evaluate((box) => box.scrollWidth - box.clientWidth)).toBe(0);
      expect(await storage.writes()).toEqual([]);
    });

  test('the whole panel can be reached in a low window', async ({ shell, page }) => {
    await page.setViewportSize({ width: 1280, height: 585 });
    await shell.goto(urls.exercise('go-253', 'learn'));
    const lastCell = page.locator('.exercise-bench').getByRole('listitem').last();

    await lastCell.scrollIntoViewIfNeeded();

    await expect(lastCell).toBeInViewport({ ratio: 1 });
  });
});
