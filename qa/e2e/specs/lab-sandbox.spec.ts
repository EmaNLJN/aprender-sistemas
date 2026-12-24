import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures';
import { STUDENT, errorBody } from '../lib/api-contract';
import { PREVIEW_MARKER, RUST_01, runIdOf } from '../lib/compiler-results';
import { copySaved, watchCopySaved } from '../lib/content-copy';
import { isSession } from '../lib/content-portions';
import { ATTEMPTS_LINE } from '../lib/lab-copy';
import { LAB_KEY } from '../lib/lab-storage';
import { urls } from '../lib/urls';

const SOLVED = 'La idea funciona en estos casos.';
const HINT = 'El programa nos dejó una pista.';
const NOT_RUN = 'No pude ejecutar esta vez.';
const RUNNING = 'Ejecutando código real…';
const DELAY =
  'Está tardando más de lo habitual. Podés seguir esperando o cancelar; tu código sigue guardado.';
const OPENED_FROM_COPY =
  'El taller abrió con la copia guardada, sin conexión con el servidor. Recargá la página para ejecutar; tu código sigue guardado.';
const TRANSPORT_CALLOUT =
  'Tu código sigue guardado. No se aprobaron ni desaprobaron pruebas sin ejecutarlas. Podés seguir con las pistas y volver a ejecutar en un rato.';

type Snapshot = { snapshot(): Promise<Record<string, string>> };

async function storedRecord(storage: Snapshot, id: string = RUST_01.id) {
  const saved = (await storage.snapshot())[LAB_KEY];
  return saved === undefined ? undefined : JSON.parse(saved).records[id];
}

function seededLab(record: Record<string, unknown>): string {
  return JSON.stringify({
    version: 1,
    records: { [RUST_01.id]: record },
    selected: { rust: null, go: null },
  });
}

async function storedHarnessEtag(page: Page): Promise<string | null> {
  return page.evaluate(async () => {
    const names = (await indexedDB.databases()).map((database) => database.name);
    if (!names.includes('taller-contenido')) return null;
    return new Promise<string | null>((resolve) => {
      const opening = indexedDB.open('taller-contenido');
      opening.onerror = () => resolve(null);
      opening.onsuccess = () => {
        const database = opening.result;
        if (!database.objectStoreNames.contains('copia')) {
          database.close();
          resolve(null);
          return;
        }
        const reading = database
          .transaction('copia', 'readonly')
          .objectStore('copia')
          .get('ultima');
        reading.onsuccess = () => {
          database.close();
          resolve(reading.result?.portions?.harness?.etag ?? null);
        };
        reading.onerror = () => {
          database.close();
          resolve(null);
        };
      };
    });
  });
}

test.describe('the wait in the sandbox of the workshop (A4)', () => {
  test('the queue place changes without a new announcement and the cancel button keeps its focus (FR-039, US4-7)', async ({
    shell,
    lab,
    compiler,
  }) => {
    const queued = (position: number) => ({ status: 'queued' as const, position });
    const release = await compiler.answerThrough(
      RUST_01,
      [queued(3), queued(3), queued(3), queued(2), queued(1), { status: 'running' }],
      'passed',
    );
    await shell.goto(urls.exercise(RUST_01.id, 'code'));
    await lab.runCode();
    await expect(lab.runLine()).toHaveText('En la fila del taller: sos el número 3.');
    await expect(lab.reviewLiveRegion()).toHaveAttribute('aria-live', 'polite');
    await expect(lab.runAnnouncement()).toHaveText('En la fila del taller.');
    const announcements = await lab.runAnnouncement().evaluateHandle((node) => {
      const seen: string[] = [];
      new MutationObserver(() => seen.push(node.textContent ?? '')).observe(node, {
        childList: true,
        characterData: true,
        subtree: true,
      });
      return seen;
    });
    await lab.cancelRunButton().evaluate((node) => node.setAttribute('data-e2e-node', 'kept'));
    await lab.cancelRunButton().focus();

    await expect(lab.runLine()).toHaveText('En la fila del taller: sos el número 1.');
    await expect(lab.runLine()).toHaveText(RUNNING);

    expect(await announcements.jsonValue()).toEqual([RUNNING]);
    await expect(lab.cancelRunButton()).toHaveAttribute('data-e2e-node', 'kept');
    await expect(lab.cancelRunButton()).toBeFocused();
    release();
    await expect(lab.reviewHeading()).toHaveText(SOLVED);
  });

  test('on the usual path, queued and then running, it announces only that it runs, once (FR-039)', async ({
    shell,
    lab,
    compiler,
  }) => {
    const release = await compiler.answerLater(RUST_01, 'passed');
    await shell.goto(urls.exercise(RUST_01.id, 'code'));
    const announcements = await lab.reviewLiveRegion().evaluateHandle((region) => {
      const seen: string[] = [];
      let current = '';
      new MutationObserver(() => {
        const text = region.querySelector('#lab-run-announcement')?.textContent ?? '';
        if (text !== current && text !== '') seen.push(text);
        current = text;
      }).observe(region, { childList: true, characterData: true, subtree: true });
      return seen;
    });

    await lab.runCode();
    await expect(lab.runAnnouncement()).toHaveText(RUNNING);
    release();
    await expect(lab.reviewHeading()).toHaveText(SOLVED);

    expect(await announcements.jsonValue()).toEqual([RUNNING]);
  });

  test('after 15 s the review adds the delay notice and keeps «Cancelar ejecución» (Q3, US4-3)', async ({
    shell,
    lab,
    compiler,
    page,
  }) => {
    await page.clock.install();
    await compiler.hold(RUST_01);
    await shell.goto(urls.exercise(RUST_01.id, 'code'));
    await lab.runCode();
    await expect(lab.runLine()).toHaveText(RUNNING);
    await expect(lab.delayNotice()).toBeHidden();

    await page.clock.fastForward(15_000);

    await expect(lab.delayNotice()).toHaveText(DELAY);
    await expect(lab.cancelRunButton()).toBeVisible();
  });

  test('cancelling in the queue asks the server to cancel, saves nothing and says so (US4-4)', async ({
    shell,
    lab,
    compiler,
    storage,
  }) => {
    await storage.watchWrites();
    await compiler.answerThrough(RUST_01, [{ status: 'queued', position: 2 }], 'passed');
    await shell.goto(urls.exercise(RUST_01.id, 'code'));
    await lab.runCode();
    await expect(lab.runLine()).toHaveText('En la fila del taller: sos el número 2.');

    await lab.cancelRunButton().click();

    await expect(shell.toast).toHaveText('Ejecución cancelada. Tu código sigue guardado.');
    await expect.poll(() => compiler.cancelCalls().length).toBe(1);
    expect(await storage.writes()).toEqual([]);
  });

  test('runs, cancels and runs again with the keyboard only (SC-009)', async ({
    shell,
    lab,
    compiler,
    page,
  }) => {
    const release = await compiler.answerLater(RUST_01, 'passed');
    await shell.goto(urls.exercise(RUST_01.id, 'code'));
    await lab.runButton().focus();

    await page.keyboard.press('Enter');
    await expect(lab.runLine()).toHaveText(RUNNING);
    await lab.cancelRunButton().focus();
    await page.keyboard.press('Enter');
    await expect(shell.toast).toHaveText('Ejecución cancelada. Tu código sigue guardado.');
    release();
    await lab.editor('rust').focus();
    await page.keyboard.press('ControlOrMeta+Enter');

    await expect(lab.reviewHeading()).toHaveText(SOLVED);
  });

  test('with the active quota it waits its turn, says when it tries again and sends the same request (Q3, US4-5)', async ({
    shell,
    lab,
    compiler,
    api,
    pageIssues,
  }) => {
    pageIssues.expectIssue(
      /status of 429/,
      'el doble rechaza el primer envío con la cuota de una activa',
    );
    compiler.rejectFirst({
      status: 429,
      headers: { 'Retry-After': '3' },
      json: {
        message: 'Ya tenés una ejecución en curso: esperá a que termine.',
        code: 'quota_exceeded',
        quota: 'active',
      },
    });
    await compiler.answer(RUST_01, 'passed');
    await shell.goto(urls.exercise(RUST_01.id, 'code'));

    await lab.runCode();

    await expect(lab.runLine()).toHaveText(
      /^Esperando turno para ejecutar: vuelvo a intentar en [34] s\.$/,
    );
    await expect(lab.reviewHeading()).toHaveText(SOLVED, { timeout: 10_000 });
    const bodies = api.callsTo('POST /api/runs').map((call) => JSON.stringify(call.body));
    expect(bodies).toHaveLength(2);
    expect(new Set(bodies).size).toBe(1);
    expect(compiler.requests).toHaveLength(1);
  });

  test('a quota with a window shows the message of the server and when to run again, without retrying (FR-011, US5-1)', async ({
    shell,
    lab,
    compiler,
    api,
    storage,
    pageIssues,
  }) => {
    pageIssues.expectIssue(/status of 429/, 'el doble rechaza el envío por la cuota de un minuto');
    compiler.rejectFirst({
      status: 429,
      headers: { 'Retry-After': '40' },
      json: {
        message: 'Hiciste demasiadas ejecuciones en el último minuto: esperá un momento.',
        code: 'quota_exceeded',
        quota: 'per_minute',
      },
    });
    await compiler.answer(RUST_01, 'passed');
    await shell.goto(urls.exercise(RUST_01.id, 'code'));

    await lab.runCode();

    await expect(lab.reviewHeading()).toHaveText(NOT_RUN);
    await expect(lab.review()).toContainText(
      'Hiciste demasiadas ejecuciones en el último minuto: esperá un momento. Podés volver a ejecutar en 40 s.',
    );
    await expect(lab.review()).toContainText(TRANSPORT_CALLOUT);
    await expect(lab.runButton()).toBeEnabled();
    expect(api.callsTo('POST /api/runs')).toHaveLength(1);
    expect((await storedRecord(storage))?.attempts).toBeUndefined();
  });

  test('an expired session asks to sign in again, keeps the code, and runs after signing in (FR-012, US2-5)', async ({
    shell,
    lab,
    compiler,
    api,
    access,
    pageIssues,
  }) => {
    pageIssues.expectIssue(/status of 401/, 'la consulta recibe 401 porque la sesión venció');
    const release = await compiler.answerLater(RUST_01, 'passed');
    await shell.goto(urls.exercise(RUST_01.id, 'code'));
    await lab.runCode();
    await expect(lab.runLine()).toHaveText(RUNNING);

    api.reply(`GET /api/runs/${runIdOf(1)}`, { status: 401, json: errorBody('unauthenticated') });

    await expect(lab.review()).toContainText(
      'Tu sesión venció: volvé a ingresar para ejecutar. Tu código sigue guardado.',
    );
    await expect(access.field('Email')).toBeVisible();
    await access.signIn(STUDENT.email, 'una contraseña de prueba bien larga');
    await expect(access.field('Email')).toBeHidden();
    release();
    await lab.runCode();
    await expect(lab.reviewHeading()).toHaveText(SOLVED);
  });

  test('another account in another tab: the notice of C3a, without retrying (US2-6)', async ({
    shell,
    lab,
    compiler,
    api,
    pageIssues,
  }) => {
    pageIssues.expectIssue(/status of 409/, 'el doble responde que la sesión cambió de cuenta');
    compiler.rejectFirst({ status: 409, json: errorBody('account_mismatch') });
    await compiler.answer(RUST_01, 'passed');
    await shell.goto(urls.exercise(RUST_01.id, 'code'));

    await lab.runCode();

    await expect(lab.reviewHeading()).toHaveText(NOT_RUN);
    await expect(lab.review()).toContainText('La sesión cambió de cuenta: recargá la página.');
    expect(api.callsTo('POST /api/runs')).toHaveLength(1);
  });
});

test.describe('a workshop opened from the saved copy (A4)', () => {
  test('does not send the run and asks to reload, and after reloading it runs', async ({
    shell,
    lab,
    compiler,
    api,
    context,
    page,
    pageIssues,
  }) => {
    pageIssues.expectIssue(/net::ERR_FAILED/, 'the session request is aborted on purpose');
    await watchCopySaved(context);
    await compiler.answer(RUST_01, 'passed');
    await shell.goto(urls.exercise(RUST_01.id, 'code'));
    expect(await copySaved(page)).toBe(true);
    await page.route(isSession, (route) => route.abort());
    await page.reload();
    await expect(page.locator('#content-copy-notice')).toBeVisible();
    await page.unroute(isSession);

    await lab.runCode();

    await expect(shell.toast).toHaveText(OPENED_FROM_COPY);
    await expect(lab.reviewHeading()).toHaveText('¿Qué queremos comprobar?');
    expect(api.callsTo('POST /api/runs')).toHaveLength(0);
    await page.reload();
    await expect(page.locator('#content-copy-notice')).toBeHidden();
    await expect(lab.reviewHeading()).toHaveText('¿Qué queremos comprobar?');
    await lab.runCode();
    await expect(lab.reviewHeading()).toHaveText(SOLVED);
    expect(compiler.requests).toHaveLength(1);
  });
});

test.describe('the results of the sandbox (A4)', () => {
  test('a timeout is a hint with the explanation of the time limit (US2-3)', async ({
    shell,
    lab,
    compiler,
  }) => {
    await compiler.finishWith(RUST_01, {
      status: 'timeout',
      phase: 'run',
      exitCode: null,
      stdout: '',
      tests: [],
    });
    await shell.goto(urls.exercise(RUST_01.id, 'code'));

    await lab.runCode();

    await expect(lab.reviewHeading()).toHaveText(HINT);
    await expect(lab.review()).toContainText(
      'La ejecución superó el tiempo límite del taller y se cortó.',
    );
    await expect(lab.review()).toContainText(
      'Probá esto: Revisá bucles que no terminan y esperas entre hilos o goroutines que nunca se destraban.',
    );
  });

  test('evidence_invalid with the three tests in pass does not solve the exercise (US2-4)', async ({
    shell,
    lab,
    compiler,
    storage,
  }) => {
    await compiler.finishWith(RUST_01, { status: 'failed', reason: 'evidence_invalid' });
    await shell.goto(urls.exercise(RUST_01.id, 'code'));

    await lab.runCode();

    await expect(lab.reviewHeading()).toHaveText(HINT);
    await expect(lab.review()).toContainText(
      'El programa terminó sin dejar correr todas las pruebas, o imprimió marcas que imitan las del taller.',
    );
    expect((await storedRecord(storage))?.solvedAt).toBeUndefined();
  });

  test('infra_error says it could not run, with the failure of the workshop and its attempt (US2-2)', async ({
    shell,
    lab,
    compiler,
    storage,
  }) => {
    await compiler.finishWith(RUST_01, {
      status: 'infra_error',
      reason: 'executor_busy',
      phase: null,
      exitCode: null,
      stdout: null,
      stderr: null,
      tests: [],
    });
    await shell.goto(urls.exercise(RUST_01.id, 'code'));

    await lab.runCode();

    await expect(lab.reviewHeading()).toHaveText(NOT_RUN);
    await expect(lab.review()).toContainText(
      'El taller no pudo ejecutar tu código por una falla propia, no de tu programa.',
    );
    expect((await storedRecord(storage))?.result).toMatchObject({
      transportError: true,
      attemptId: 101,
    });
  });

  test('a result keeps the id of its attempt after reloading, and the attempts of v1 stay as they were (FR-019, FR-021, US3)', async ({
    shell,
    lab,
    compiler,
    storage,
    page,
  }) => {
    await storage.seed({ [LAB_KEY]: seededLab({ attempts: 4 }) });
    await compiler.answer(RUST_01, 'passed');
    await shell.goto(urls.exercise(RUST_01.id, 'code'));

    await lab.runCode();

    await expect(lab.reviewHeading()).toHaveText(SOLVED);
    await expect(lab.review()).toContainText(ATTEMPTS_LINE);
    expect(await storedRecord(storage)).toMatchObject({ attempts: 4, result: { attemptId: 101 } });
    await page.reload();
    await expect(lab.reviewHeading()).toHaveText(SOLVED);
    expect((await storedRecord(storage))?.result.attemptId).toBe(101);
  });

  test('a draft over 64 KiB is not sent and the lab says so (FR-002)', async ({
    shell,
    lab,
    compiler,
    storage,
    api,
  }) => {
    await storage.seed({ [LAB_KEY]: seededLab({ draft: '€'.repeat(21_846) }) });
    await compiler.answer(RUST_01, 'passed');
    await shell.goto(urls.exercise(RUST_01.id, 'code'));

    await lab.runCode();

    await expect(shell.toast).toHaveText(
      'El taller admite programas de hasta 64 KB. Reducí el código antes de volver a ejecutar.',
    );
    expect(api.callsTo('POST /api/runs')).toHaveLength(0);
  });
});

test.describe('the preview with the template of the server (A4)', () => {
  test('shows the program of the server with zeros, and the copy copies it (FR-026, FR-030, US6)', async ({
    shell,
    lab,
    page,
  }) => {
    await page.addInitScript(() => {
      const copied: string[] = [];
      (window as unknown as { __e2eCopied: string[] }).__e2eCopied = copied;
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: async (text: string) => void copied.push(text) },
      });
    });
    await shell.goto(urls.exercise(RUST_01.id, 'code'));

    await lab.programPreviewToggle().click();

    await expect(lab.programPreview()).toContainText(`${PREVIEW_MARKER}t1:{}`);
    await expect(lab.programPreview()).toContainText(`__TALLER_END__${'0'.repeat(32)}:3`);
    await expect(lab.programNote()).toContainText('que acá se muestra con ceros');
    const preview = await lab.programPreview().textContent();
    await lab.copyProgramButton().click();
    await expect(shell.toast).toHaveText('Código copiado. Incluye las pruebas.');
    const copied = await page.evaluate(
      () => (window as unknown as { __e2eCopied: string[] }).__e2eCopied,
    );
    expect(copied).toEqual([preview]);
  });

  test('without the template the preview and the copy say so, and running still works (FR-029, US6-4)', async ({
    shell,
    lab,
    api,
    compiler,
    pageIssues,
  }) => {
    pageIssues.expectIssue(/status of 503/, 'el doble no tiene la plantilla');
    api.on('GET /api/harness', () => ({ status: 503, json: errorBody('server_error') }));
    await compiler.answer(RUST_01, 'passed');
    await shell.goto(urls.exercise(RUST_01.id, 'code'));

    await lab.programPreviewToggle().click();

    await expect(lab.programNote()).toHaveText(
      'La vista previa no está disponible ahora: el taller todavía no mandó la plantilla del programa. Ejecutar y revisar sigue funcionando.',
    );
    await expect(lab.programPreview()).toBeHidden();
    await lab.copyProgramButton().click();
    await expect(shell.toast).toHaveText(
      'Todavía no se puede copiar el programa completo: falta la plantilla del taller.',
    );
    await lab.runCode();
    await expect(lab.reviewHeading()).toHaveText(SOLVED);
  });

  test('the template is revalidated with If-None-Match after reloading (FR-029)', async ({
    shell,
    api,
    page,
  }) => {
    await shell.goto(urls.exercise(RUST_01.id, 'code'));
    await expect.poll(() => api.callsTo('GET /api/harness').length).toBe(1);
    await expect.poll(() => storedHarnessEtag(page)).not.toBeNull();
    const etag = await storedHarnessEtag(page);

    await page.reload();

    await expect.poll(() => api.callsTo('GET /api/harness').length).toBe(2);
    expect(api.callsTo('GET /api/harness')[1].ifNoneMatch).toBe(etag);
  });
});

test.describe('without the Playground (A4, Q2)', () => {
  test('the guide, the notice under the button and the preview talk about the workshop (FR-033, US7-4)', async ({
    shell,
    lab,
    page,
  }) => {
    await shell.goto(urls.exercise(RUST_01.id, 'code'));

    await expect(lab.executionGuide()).toContainText(
      'El taller compila tu programa en su propio entorno aislado y ejecuta los tres casos.',
    );
    await expect(lab.runDisclosure()).toHaveText(
      'Al ejecutar, tu código viaja al servidor del taller, que lo compila y lo ejecuta en un entorno aislado. Necesita conexión. El taller agrega la entrada del programa y las pruebas; editá las funciones del ejercicio.',
    );
    await expect(lab.runDisclosure().getByRole('link')).toHaveCount(0);
    await expect(page.getByRole('main')).not.toContainText('Playground');
  });
});

test.describe('at 590 px (SC-009)', () => {
  test.use({ viewport: { width: 590, height: 900 } });

  test('the notices of the wait fit without a horizontal scroll', async ({
    shell,
    lab,
    compiler,
    page,
  }) => {
    await page.clock.install();
    await compiler.answerThrough(RUST_01, [{ status: 'queued', position: 12 }], 'passed');
    await shell.goto(urls.exercise(RUST_01.id, 'code'));
    await lab.runCode();
    await expect(lab.runLine()).toHaveText('En la fila del taller: sos el número 12.');

    await page.clock.fastForward(15_000);

    await expect(lab.delayNotice()).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      ),
    ).toBe(true);
    const box = await lab.delayNotice().boundingBox();
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(590);
  });
});
