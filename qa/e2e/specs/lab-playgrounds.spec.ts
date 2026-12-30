import { expect, test } from '../fixtures';
import { urls } from '../lib/urls';

// One exercise of each topic that builds something from scratch can be played with: what to touch, and what it answers.
const PLAYGROUNDS = [
  ['rust-166', 'button', 'Abrir la que sigue', 'Abriste la 4: quedó arriba de la pila.'],
  ['go-164', 'button', 'mapa', 'Abriste mapa: va arriba de todo. Ya son 2 páginas.'],
  ['rust-171', 'button', 'Seguir', 'El 4 pasó la papa, y volvió al final. Ahora la tiene el 8.'],
  ['go-172', 'button', 'Llega ropa', 'Llegó campera: queda arriba de entrada.'],
  [
    'rust-176',
    'button',
    'Mudar la clave que sigue',
    'Al 15 le toca 15 % 10, que vale 5: pasa del cajón 0 al 5.',
  ],
  ['go-177', 'button', '8', 'Con 8 casilleros, al más lleno le tocan 3 socios.'],
  [
    'rust-182',
    'button',
    'Llega un 7',
    'Llegó un 7: se anota en el lugar 5. Arriba tiene al 4, en el lugar 2.',
  ],
  [
    'go-181',
    'button',
    'Abrir la de arriba',
    'Abriste viaje. Adentro hay dos: anotaste hotel, y después fotos.',
  ],
  [
    'rust-183',
    'button',
    'Decir el del medio',
    'Dijiste el 50: más alto. Quedan del 51 al 100, son 50.',
  ],
  ['go-186', 'button', 'Anotar a iris', 'iris empieza en el lugar 0, donde está nora.'],
  ['rust-189', 'button', 'Varilla 3', 'Colgaste la 3, a la derecha de la 1. Ahora la 1 mide 2.'],
  [
    'go-192',
    'button',
    'Cartel 6',
    'Pintaste el 6 de rojo. Después del 1, por la izquierda hay 2 negros, y por la derecha, 1: no se cumple la segunda regla.',
  ],
  [
    'go-195',
    'button',
    'Cara',
    'Cara: en el piso 1 también se detiene el ascensor 2. Se vuelve a tirar.',
  ],
  [
    'rust-196',
    'button',
    'Seguir viaje',
    'La línea 3 para en la 22, que no se pasa: te detenés ahí.',
  ],
  ['rust-201', 'button', 'Llega la 30', 'La 30 entró en el cajón 0.'],
  [
    'go-202',
    'button',
    'Leer la página',
    'Página 0: sirve el 10. El último es 10, menor que 45: sigue la página 2.',
  ],
  ['rust-204', 'button', 'mapa', '«mapa» no comparte nada: agrega sus 4 letras.'],
  ['go-206', 'button', 't', 'Con «t» puede ofrecer 5: tarta, taza, tela, telar y tele.'],
  ['go-211', 'button', 'Juntar con la vecina', 'La vecina, 17, está a la derecha: juntas dan 992.'],
  [
    'rust-212',
    'button',
    'Comparar las de la izquierda',
    'A la izquierda, 659 y 690: distintas. El cambio está ahí.',
  ],
  [
    'rust-213',
    'button',
    'Cambiar el bloque 1',
    'El dato del bloque 1 pasó de 3 a 4. Su huella ahora es 190, y el bloque 2 guarda 189.',
  ],
  [
    'go-215',
    'button',
    'Dividir por 16',
    'Al dividir 300 por 16 sobran 12: es la puerta del piso 3. Quedan 18.',
  ],
  [
    'rust-218',
    'button',
    'Seguir el papel',
    'El papel decía 4: fuiste a la casa 4. Adentro hay un 2.',
  ],
  [
    'go-218',
    'button',
    'Seguir el papel',
    'El papel decía 5: fuiste al casillero 5. Su papel dice 3.',
  ],
  [
    'rust-223',
    'button',
    'let otra = lista;',
    'La ficha pasó a otra. Los números siguen en el mismo lugar: no se copió ninguno.',
  ],
  [
    'go-223',
    'button',
    'nueva := receta',
    'Se copió la ficha, y no los números: las dos llevan al casillero 100.',
  ],
  [
    'rust-231',
    'button',
    'Pasar el primero',
    'El 7 se desenganchó de origen, y quedó adelante en destino.',
  ],
  ['go-232', 'button', 'Dar un paso', 'La tortuga está en la 2, y la liebre, en la 3.'],
  [
    'rust-237',
    'button',
    'Rotar a la derecha',
    'Subió el 4, y el 8 bajó a su derecha. El 6, que estaba a la derecha del 4, ahora está a la izquierda del 8.',
  ],
  [
    'go-237',
    'button',
    '70',
    'Con el 70 arriba, el 55 y el 60 quedan en Mas, y son menores. Se rompe el orden.',
  ],
  ['rust-239', 'button', 'borrow()', 'Ana entró a mirar.'],
  [
    'go-241',
    'button',
    'Usar la 1',
    'La 1 pasó adelante de todo. Se cambiaron 6 direcciones, y no se copió ninguna ventana.',
  ],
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
  [
    'rust-283',
    'button',
    'Correr a la derecha',
    'Se corrieron un lugar a la derecha: 20 pasó a 10.',
  ],
  ['go-283', 'switch', 'Cable de 1', '16 + 4 + 1: vale 21.'],
  ['go-288', 'button', 'Pasar por la llave', 'El 72 pasó por la llave 20, y quedó 92.'],
  ['rust-292', 'switch', 'Cable de 1', 'Hay 1 cable distinto: el de 1.'],
  ['rust-293', 'button', 'Avanzar 10', 'La casa 4100: página 1, lugar 4.'],
  ['go-293', 'button', '16', 'El casillero 4090: página 255, lugar 10.'],
  [
    'rust-299',
    'button',
    'Mirar el renglón',
    'Primer piso, tabla 0: el renglón 0 dice 1. Hay que seguir en la tabla 1.',
  ],
  [
    'go-301',
    'button',
    'Mirar el renglón',
    'Lectura 1, casillero 16: dice 20. Ahí empieza la otra tabla.',
  ],
  ['rust-304', 'button', '6', 'La página 6 va en el gancho 2, que estaba vacío: es un fallo.'],
  ['go-304', 'button', '6', 'La página 6 no estaba: es un fallo. Se anota al final.'],
  ['rust-309', 'button', 'Pedir', 'Un programa quiere leer: pasa, y ni se entera.'],
  ['go-312', 'button', 'Pedir', 'Un programa quiere leer: pasa, y ni se entera.'],
  [
    'rust-313',
    'button',
    '4096',
    'La casa 4096 es de la página 1, que no tenía marco: el kernel le consigue uno.',
  ],
  ['go-317', 'button', '8', 'La página 8 no estaba: un viaje al disco, y llegan la 8 y la 9.'],
  ['rust-318', 'button', 'Usar la que sigue', 'Usó la 1. No estaba: un viaje al disco.'],
  ['go-319', 'button', 'Usar la que sigue', 'Usó la 1. No estaba: un viaje al disco.'],
  ['rust-323', 'button', '2 seguidos', 'Entra, desde el broche 4.'],
  [
    'go-324',
    'button',
    '4 seguidos',
    'Está repartido: hay 5 libres, y el hueco más grande es de 2.',
  ],
  [
    'rust-328',
    'button',
    'Buscar en el mapa que sigue',
    'El mapa de la invitada manda la página 0 a su marco 1.',
  ],
  [
    'go-329',
    'button',
    'Buscar en el mapa que sigue',
    'El mapa de la invitada manda la página 0 a su marco 1.',
  ],
  [
    'rust-337',
    'button',
    'Pedir',
    'Página 0, leer: la MMU no se acordaba, y caminó el mapa. La página no estaba, y el kernel le consiguió el marco 6. Los permisos alcanzan: pasa.',
  ],
  [
    'go-337',
    'button',
    'Programa 1',
    'Pasó al programa 1: cambia el mapa, y los recuerdos empiezan de cero.',
  ],
] as const;

const SCENES_FAILED = /No se pudieron abrir las escenas/;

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

  test('an exercise opens with its picture when the scenes do not arrive', async ({
    shell,
    page,
    pageIssues,
  }) => {
    pageIssues.expectIssue(/ERR_FAILED/, 'the browser reports the file that did not arrive');
    pageIssues.expectIssue(SCENES_FAILED, 'the page leaves the reason in the console');
    await page.route('**/assets/playground-*.js', (route) => route.abort());
    const failure = page.waitForEvent('console', (message) => SCENES_FAILED.test(message.text()));
    await shell.goto(urls.exercise('rust-283', 'learn'));
    await failure;

    await expect(page.getByRole('heading', { level: 1, name: 'Tachar tres cifras' })).toBeVisible();
    await expect(page.locator('.exercise-scene .miniature')).toBeVisible();
    await expect(page.locator('.exercise-bench')).toHaveCount(0);
  });

  test('the whole panel can be reached in a low window', async ({ shell, page }) => {
    await page.setViewportSize({ width: 1280, height: 585 });
    await shell.goto(urls.exercise('go-253', 'learn'));
    const lastCell = page.locator('.exercise-bench').getByRole('listitem').last();

    await lastCell.scrollIntoViewIfNeeded();

    await expect(lastCell).toBeInViewport({ ratio: 1 });
  });
});
