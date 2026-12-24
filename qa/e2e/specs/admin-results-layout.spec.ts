import { expect, test } from '../fixtures';
import { ADMIN } from '../lib/api-contract';
import { ANA_ROW, OWN_ROW, adminUser, linkFor, pageOf } from '../lib/admin-contract';
import { urls } from '../lib/urls';

const LONG_EMAIL = 'maria.de.los.angeles.fernandez.etcheverry@universidad.example';
const LONG_NAME = adminUser({
  id: 20,
  name: 'María de los Ángeles Fernández Etcheverry',
  email: LONG_EMAIL,
});

test.use({ sessionAccount: ADMIN });

test.beforeEach(({ api }) => {
  api.on('GET /api/admin/users', () => ({
    status: 200,
    json: pageOf([OWN_ROW, ANA_ROW, LONG_NAME]),
  }));
  api.on('GET /api/admin/invitations', () => ({ status: 200, json: pageOf([]) }));
  api.on('POST /api/admin/invitations', () => ({
    status: 200,
    json: {
      data: [
        {
          email: LONG_EMAIL,
          result: 'created',
          expiresAt: '2026-10-12T15:30:00.000Z',
          url: linkFor(LONG_EMAIL),
        },
      ],
    },
  }));
});

for (const width of [320, 390]) {
  test(`shows the links of an invitation without scrolling sideways at ${width} px`, async ({
    admin,
    shell,
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    await admin.invite([LONG_EMAIL]);
    const result = admin.dialog('Resultado');
    await expect(
      result.getByRole('button', { name: `Copiar el enlace de ${LONG_EMAIL}` }),
    ).toBeInViewport({ ratio: 1 });
    const labelLines = await result
      .getByRole('button', { name: `Copiar el enlace de ${LONG_EMAIL}` })
      .evaluate((button) => {
        const text = document.createRange();
        text.selectNodeContents(button);
        return text.getClientRects().length;
      });
    expect(labelLines).toBe(1);
    expect(await result.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
      true,
    );
  });
}

for (const width of [320, 1280]) {
  test(`does not break the words of the accounts table at ${width} px`, async ({
    admin,
    shell,
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await shell.goto(urls.view('recorrido'));
    await admin.open();
    const row = admin.row(/Ana Pérez/);
    for (const word of ['Alumno', 'Activa']) {
      const lines = await row.getByRole('cell', { name: word, exact: true }).evaluate((cell) => {
        const text = document.createRange();
        text.selectNodeContents(cell);
        return text.getClientRects().length;
      });
      expect(lines).toBe(1);
    }
  });
}
