import { randomBytes } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import { expect, test as base, type APIRequestContext, type Page } from '@playwright/test';
import {
  compose,
  openAccount,
  removeAccount,
  runSql,
  type CheckAccount,
} from '../../lib/api-account';
import { PageIssues } from '../fixtures/page-issues';
import { curriculumIds } from '../lib/curriculum';
import { urls, type View } from '../lib/urls';
import { AccessPage } from '../pages/access';
import { AccountPage } from '../pages/account';
import { AdminPage } from '../pages/admin';
import { CampaignPage } from '../pages/campaign';
import { LabPage } from '../pages/lab';
import { ShellPage } from '../pages/shell';
import { SystemsPage } from '../pages/systems';

// The walk of the policy of specs/008-c4-exposicion (research.md, R29): a real stack, no API double.

interface Violation {
  page: string;
  directive: string;
  blocked: string;
  source: string;
}

const VIEWS: readonly View[] = [
  'recorrido',
  'campana',
  'sistemas',
  'atlas',
  'laboratorio',
  'biblioteca',
  'proyecto',
  'metodo',
];
const [WORLD_ID, WORLD] = Object.entries(curriculumIds.worlds)[0];
const CACHE_CORE = curriculumIds.workshops.cache.cores.rust;
const DEEP_LINKS = [
  urls.exercise('rust-02', 'learn'),
  urls.campaignMission(WORLD_ID, WORLD.trainingIds[0]),
  urls.systemsCode('cache', CACHE_CORE),
  urls.world(WORLD_ID),
  urls.workshop('go', 'heap', 'explore'),
];
// The server takes 10 invitation requests per minute and network (lookup and accept).
const INVITATION_WINDOW_SECONDS = 60;

const test = base.extend<{ issues: PageIssues }>({
  issues: [
    async ({ context, page }, use) => {
      const violations: Violation[] = [];
      await context.exposeBinding('reportViolation', (_source, violation: Violation) => {
        violations.push(violation);
      });
      await context.addInitScript(() => {
        document.addEventListener('securitypolicyviolation', (event) => {
          const report = (window as unknown as { reportViolation(value: unknown): void })
            .reportViolation;
          report({
            page: location.pathname + location.search + location.hash,
            directive: event.effectiveDirective,
            blocked: event.blockedURI,
            source: `${event.sourceFile}:${event.lineNumber}`,
          });
        });
      });
      const issues = new PageIssues(page);
      await use(issues);
      expect.soft(violations, 'Violaciones de la CSP').toEqual([]);
      issues.assertClean();
    },
    { auto: true },
  ],
});

/** Waits, at most once and on purpose, until the server takes `needed` more invitation requests. */
async function reserveInvitationRequests(
  request: APIRequestContext,
  needed: number,
): Promise<void> {
  const probe = await request.post('/api/auth/invitations/lookup', {
    headers: { Accept: 'application/json', 'Sec-Fetch-Site': 'same-origin' },
    data: { token: 'no-existe' },
  });
  const remaining = Number(probe.headers()['x-ratelimit-remaining'] ?? 0);
  if (probe.status() !== 429 && remaining >= needed) return;
  const retryAfter = Number(probe.headers()['retry-after'] ?? INVITATION_WINDOW_SECONDS);
  await sleep((Math.min(retryAfter, INVITATION_WINDOW_SECONDS) + 1) * 1000);
}

function artisan(...args: string[]): string {
  return compose(['exec', '-T', 'php', 'php', 'artisan', ...args]);
}

function linkFragment(output: string, pattern: RegExp): string {
  const fragment = output.match(pattern)?.[0];
  if (fragment === undefined) throw new Error('El comando no imprimió el enlace.');
  return fragment;
}

function newEmail(): string {
  return `check-walk-${randomBytes(6).toString('hex')}@taller.invalid`;
}

function newPassword(): string {
  return randomBytes(16).toString('hex');
}

/** A goto that only changes the hash keeps the document: start from a blank one. */
async function openDocument(page: Page, url: string) {
  await page.goto('about:blank');
  const response = await page.goto(url);
  if (response === null) throw new Error(`No hubo respuesta para ${url}`);
  return response;
}

async function signIn(page: Page, email: string, password: string): Promise<void> {
  await openDocument(page, '/');
  await new AccessPage(page).signIn(email, password);
  await expect(new AccountPage(page).entry).toBeVisible();
}

async function walkViews(shell: ShellPage): Promise<void> {
  for (const view of VIEWS) {
    await test.step(`la vista ${view}`, async () => {
      await shell.goto(urls.view(view));
      await expect(shell.heading(view)).toBeVisible();
    });
  }
}

function nonceOf(policy: string | undefined): string {
  const nonce = policy?.match(/'nonce-([0-9a-f]{32})'/)?.[1];
  if (nonce === undefined) throw new Error(`La política no trae un nonce: ${policy}`);
  return nonce;
}

test.describe('the account screens', () => {
  const email = newEmail();

  test.afterAll(() => removeAccount(email));

  test('sign-in, sign-up, password, data, reset, privacy and deletion', async ({
    page,
    request,
  }) => {
    const access = new AccessPage(page);
    const account = new AccountPage(page);
    let password = newPassword();
    await reserveInvitationRequests(request, 3);

    await test.step('el ingreso y el aviso de privacidad', async () => {
      await openDocument(page, '/');
      await expect(access.heading('Ingresá al taller')).toBeVisible();
      await access.button('Aviso de privacidad').click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.getByRole('dialog').getByRole('button', { name: 'Cerrar' }).click();
    });

    await test.step('el alta con una invitación', async () => {
      const link = linkFragment(artisan('taller:invite', email), /#invitacion=\S+/);
      await openDocument(page, `/${link}`);
      await access.createAccount('Check', password);
      await expect(account.entry).toBeVisible();
    });

    await test.step('cambiar la contraseña', async () => {
      const next = newPassword();
      await account.open();
      const dialog = await account.openAction('Cambiar la contraseña');
      const changed = page.waitForResponse('**/api/me/password');
      await account.changePassword(password, next);
      expect((await changed).ok()).toBe(true);
      password = next;
      await expect(dialog.getByRole('status')).toContainText(/contraseña/i);
    });

    await test.step('descargar mis datos', async () => {
      await openDocument(page, urls.view('recorrido'));
      await account.open();
      await account.openAction('Descargar mis datos');
      const exported = page.waitForResponse('**/api/me/export');
      const downloading = page.waitForEvent('download');
      await account.confirmWithPassword('Descargar mis datos', password);
      const disposition = (await exported).headers()['content-disposition'];
      const download = await downloading;
      expect(disposition).toContain(`filename="${download.suggestedFilename()}"`);
      expect(await download.failure()).toBeNull();
    });

    await test.step('salir', async () => {
      await openDocument(page, urls.view('recorrido'));
      await account.open();
      await account.signOut();
      await expect(access.heading('Ingresá al taller')).toBeVisible();
    });

    await test.step('restablecer la contraseña', async () => {
      const link = linkFragment(artisan('taller:password-reset-link', email), /#restablecer=\S+/);
      await openDocument(page, `/${link}`);
      password = newPassword();
      await access.chooseNewPassword(password);
      await expect(access.field('Email')).toHaveValue(email);
      await access.field('Contraseña').fill(password);
      await access.button('Ingresar').click();
      await expect(account.entry).toBeVisible();
    });

    await test.step('aceptar un aviso de privacidad nuevo', async () => {
      runSql(`UPDATE users SET privacy_version = 'walk-old' WHERE email = '${email}'`);
      await openDocument(page, urls.view('recorrido'));
      await expect(access.heading('Aviso de privacidad')).toBeVisible();
      await access.button('Acepto').click();
      await expect(account.entry).toBeVisible();
    });

    await test.step('borrar la cuenta', async () => {
      await openDocument(page, urls.view('recorrido'));
      await account.open();
      const dialog = await account.openAction('Borrar mi cuenta');
      await account.confirmWithPassword('Borrar mi cuenta', password);
      await dialog.getByRole('button', { name: 'Entendido', exact: true }).click();
      await expect(access.heading('Ingresá al taller')).toBeVisible();
    });
  });
});

test.describe('the workshop of a student', () => {
  let student: CheckAccount;

  test.beforeAll(async ({ playwright, baseURL }) => {
    const request = await playwright.request.newContext({ baseURL });
    await reserveInvitationRequests(request, 1);
    await request.dispose();
    student = await openAccount(baseURL!);
  });
  test.afterAll(() => student.close());

  test('has a new nonce and no validator in every HTML response', async ({ request }) => {
    const nonces: string[] = [];
    for (let i = 0; i < 2; i += 1) {
      const response = await request.get('/');
      const headers = response.headers();
      const nonce = nonceOf(headers['content-security-policy']);
      expect(await response.text()).toContain(`nonce="${nonce}"`);
      expect(headers).not.toHaveProperty('etag');
      expect(headers).not.toHaveProperty('last-modified');
      nonces.push(nonce);
    }
    expect(nonces[0]).not.toBe(nonces[1]);
  });

  test('views, deep links and the export of the progress', async ({ page }) => {
    const shell = new ShellPage(page);
    await signIn(page, student.email, student.password);
    await walkViews(shell);
    for (const link of DEEP_LINKS) {
      await test.step(`el enlace ${link}`, async () => {
        await page.goto('about:blank');
        await shell.goto(link);
        await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      });
    }
    await test.step('exportar mi progreso', async () => {
      await shell.goto(urls.view('recorrido'));
      const downloading = page.waitForEvent('download');
      await page.getByRole('button', { name: /Exportar mi progreso/ }).click();
      expect(await (await downloading).failure()).toBeNull();
    });
  });

  test('the editor takes the nonce of its document', async ({ page }) => {
    const lab = new LabPage(page);
    await signIn(page, student.email, student.password);
    const response = await openDocument(page, urls.exercise('rust-02', 'code'));
    await expect(lab.editor('rust')).toBeVisible();
    const nonce = nonceOf(response.headers()['content-security-policy']);

    await test.step('la hoja de CodeMirror y la numeración', async () => {
      const styleNonces = await page
        .locator('style')
        .evaluateAll((styles) =>
          styles
            .filter((style) => style.textContent?.includes('.cm-'))
            .map((style) => (style as HTMLStyleElement).nonce),
        );
      expect(styleNonces.length).toBeGreaterThan(0);
      expect(new Set(styleNonces)).toEqual(new Set([nonce]));
      const gutter = page.locator('.cm-lineNumbers .cm-gutterElement');
      await expect(gutter.first()).toHaveCSS('visibility', 'hidden');
      await expect(gutter.nth(1)).toHaveText('1');
      await expect(gutter.nth(1)).toBeVisible();
    });

    await test.step('el autocompletado y la búsqueda', async () => {
      await lab.editor('rust').click();
      await page.keyboard.press('ControlOrMeta+End');
      await page.keyboard.insertText('\nfn');
      await page.keyboard.press('Control+Space');
      await expect(page.locator('.cm-tooltip-autocomplete')).toBeVisible();
      await page.keyboard.press('Escape');
      await lab.editor('rust').click();
      await page.keyboard.press('ControlOrMeta+f');
      await expect(page.locator('.cm-search')).toBeVisible();
    });
  });

  // Campaign celebrates only after four whole worlds; a workshop uses the same canvas and needs one
  // real run, two observations and the checkpoint.
  test('a real run and the celebration of the third seal', async ({ page }) => {
    const lab = new LabPage(page);
    const systems = new SystemsPage(page);
    const shell = new ShellPage(page);
    await signIn(page, student.email, student.password);

    await test.step('ejecutar el núcleo de la caché en el sandbox', async () => {
      await shell.goto(urls.systemsCode('cache', CACHE_CORE));
      await lab.solutionToggle().click();
      await lab.loadSolutionButton().click();
      if (await lab.confirmDialog().isVisible()) await lab.continueButton().click();
      const submitted = page.waitForResponse(
        (response) =>
          response.url().endsWith('/api/runs') && response.request().method() === 'POST',
      );
      await lab.runCode();
      expect((await submitted).ok()).toBe(true);
      await expect(lab.runningButton()).toHaveCount(0, { timeout: 120_000 });
    });

    await test.step('completar el modelo y el checkpoint', async () => {
      await shell.goto(urls.workshop('rust', 'cache', 'explore'));
      await expect(systems.seal('Código verificado')).toHaveClass(/earned/);
      for (const key of ['A', 'B', 'C', 'A', 'D']) {
        await systems.modelButton(`Leer ${key}`).click();
      }
      await systems.checkpointOption('B').click();
      await expect(systems.celebration()).toHaveCount(1);
      await expect(systems.celebration()).toHaveCSS('position', 'fixed');
    });
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test('views, the editor and the account dialog at 390 px', async ({ page }) => {
      const account = new AccountPage(page);
      await signIn(page, student.email, student.password);
      await walkViews(new ShellPage(page));
      await openDocument(page, urls.exercise('rust-02', 'code'));
      await expect(new LabPage(page).editor('rust')).toBeVisible();
      await openDocument(page, urls.view('campana'));
      await expect(new CampaignPage(page).worldMap()).toBeVisible();
      await account.open();
      await expect(account.dialog).toBeVisible();
    });
  });
});

test.describe('the administration', () => {
  let admin: CheckAccount;
  let bystander: CheckAccount;
  const invited = newEmail();

  test.beforeAll(async ({ playwright, baseURL }) => {
    const request = await playwright.request.newContext({ baseURL });
    await reserveInvitationRequests(request, 2);
    await request.dispose();
    admin = await openAccount(baseURL!, 'admin');
    bystander = await openAccount(baseURL!);
  });
  test.afterAll(() => {
    removeAccount(invited);
    bystander?.close();
    admin?.close();
  });

  test('accounts, filters, invitations and the password on a 423', async ({ page, issues }) => {
    const adminPage = new AdminPage(page, new AccountPage(page));
    const invitationsTitle = adminPage.region.getByRole('heading', {
      name: 'Invitaciones',
      exact: true,
    });
    const result = adminPage.dialog('Resultado');
    const closeResult = async () => {
      await result.getByRole('button', { name: 'Listo' }).click();
      await result.getByRole('button', { name: 'Cerrar igual' }).click();
      await expect(result).toBeHidden();
    };
    await signIn(page, admin.email, admin.password);
    await adminPage.open();
    await expect(adminPage.table('Cuentas del taller, por nombre')).toBeVisible();

    await test.step('buscar y filtrar cuentas', async () => {
      await adminPage.field('Buscar por nombre o email').fill(bystander.email);
      await adminPage.button('Buscar').click();
      await adminPage.field('Rol').selectOption({ label: 'Alumno' });
      await expect(adminPage.row(new RegExp(bystander.email))).toBeVisible();
    });

    await test.step('deshabilitar, confirmando la contraseña', async () => {
      issues.expectIssue(/status of 423/, 'el 423 de la primera acción sensible');
      await adminPage.button('Deshabilitar a Check').click();
      await adminPage
        .dialog('¿Deshabilitar la cuenta de Check?')
        .getByRole('button', { name: 'Deshabilitar', exact: true })
        .click();
      await adminPage.confirmPassword(admin.password);
      await expect(adminPage.notice('La cuenta de Check quedó deshabilitada.')).toBeVisible();
    });

    await test.step('invitar por enlace', async () => {
      await adminPage.invite([invited]);
      await expect(result.getByRole('listitem')).toContainText(invited);
      await closeResult();
    });

    await test.step('reenviar la invitación', async () => {
      await adminPage.button(`Reenviar la invitación de ${invited}`).click();
      await adminPage
        .dialog(`¿Generar un enlace nuevo para ${invited}?`)
        .getByRole('button', { name: 'Generar el enlace' })
        .click();
      await expect(result.getByRole('textbox', { name: `Enlace de ${invited}` })).toBeVisible();
      await closeResult();
    });

    await test.step('revocar la invitación', async () => {
      await adminPage.button(`Revocar la invitación de ${invited}`).click();
      await adminPage
        .dialog(`¿Revocar la invitación de ${invited}?`)
        .getByRole('button', { name: 'Revocar', exact: true })
        .click();
      await expect(invitationsTitle).toBeFocused();
      await expect(adminPage.notice(`Revocamos la invitación de ${invited}.`)).toBeVisible();
    });
  });
});

// FR-025: a form on another site must not replace the session cookie of the account.
test.describe('another site', () => {
  let victim: CheckAccount;
  let otherSite: Server;
  let otherSiteUrl: string;

  test.beforeAll(async ({ playwright, baseURL }) => {
    const request = await playwright.request.newContext({ baseURL });
    await reserveInvitationRequests(request, 1);
    await request.dispose();
    victim = await openAccount(baseURL!);
    const target = new URL('/api/auth/logout', baseURL);
    // localhost and 127.0.0.1 are two sites for the browser.
    const otherHost = target.hostname === 'localhost' ? '127.0.0.1' : 'localhost';
    otherSite = createServer((_request, response) => {
      response.setHeader('Content-Type', 'text/html; charset=utf-8');
      response.end(
        `<!doctype html><link rel="icon" href="data:,"><form method="post" action="${target.href}"></form>` +
          '<script>document.forms[0].submit()</script>',
      );
    });
    await new Promise<void>((resolve) => otherSite.listen(0, otherHost, resolve));
    otherSiteUrl = `http://${otherHost}:${(otherSite.address() as AddressInfo).port}/`;
  });
  test.afterAll(() => {
    otherSite?.close();
    victim?.close();
  });

  test('cannot close the session with a form', async ({ page, context, issues }) => {
    await signIn(page, victim.email, victim.password);
    const sessionCookie = async () =>
      (await context.cookies()).find((cookie) => /session$/.test(cookie.name))?.value;
    const sessionUser = async () => {
      const response = await page.request.get('/api/session');
      return ((await response.json()) as { user: { id: number; email: string } | null }).user;
    };
    // Laravel encrypts the cookie again in every response: read it with nothing in flight.
    await page.waitForLoadState('networkidle');
    await page.goto('about:blank');
    const before = await sessionCookie();
    expect(before).toBeDefined();

    await test.step('el formulario de otro sitio recibe 419 sin cookie', async () => {
      issues.expectIssue(/status of 419/, 'el 419 de la escritura de otro sitio');
      const rejected = page.waitForResponse('**/api/auth/logout');
      await page.goto(otherSiteUrl);
      const response = await rejected;
      expect(response.status()).toBe(419);
      expect(await response.json()).toMatchObject({ code: 'csrf_token_mismatch' });
      expect(await response.headerValue('set-cookie')).toBeNull();
      await page.waitForURL('**/api/auth/logout');
    });

    await test.step('la sesión sigue siendo la misma', async () => {
      expect(await sessionCookie()).toBe(before);
      expect((await sessionUser())?.email).toBe(victim.email);
    });

    await test.step('una escritura del mismo origen sigue funcionando', async () => {
      await openDocument(page, '/');
      const userId = String((await sessionUser())?.id);
      const status = await page.evaluate(
        async ({ password, userId }) => {
          const xsrf = document.cookie.match(/XSRF-TOKEN=([^;]+)/)?.[1] ?? '';
          const response = await fetch('/api/auth/confirm-password', {
            method: 'POST',
            headers: {
              Accept: 'application/json',
              'Content-Type': 'application/json',
              'X-XSRF-TOKEN': decodeURIComponent(xsrf),
              'X-Taller-User': userId,
            },
            body: JSON.stringify({ password }),
          });
          return response.status;
        },
        { password: victim.password, userId },
      );
      expect(status).toBe(201);
    });
  });
});
