/* Cuarenta arranques a la vez desde una misma IP contra el stack (A3, FR-042 y SC-007).
 * Con el stack levantado y la imagen web de A3: node qa/classroom-boot-check.ts
 */
import assert from 'node:assert/strict';
import { chromium, type BrowserContext } from '@playwright/test';
import { openAccount } from './lib/api-account.ts';

const BASE = `http://127.0.0.1:${process.env.TALLER_PORT ?? '8080'}`;
const CLASSROOM = 40;
const FIRST_VIEW = '#main h1, #main [data-content-gate="failed"]';
const FAILED = '#main [data-content-gate="failed"]';

const RECORD_SAVED_COPIES = `window.__copySaved = [];
  window.addEventListener('taller:content-copy-saved', (event) => window.__copySaved.push(event.detail.saved));`;

interface Start {
  failure: string | null;
  ms: number;
}

function cookiesOf(header: string): { name: string; value: string; url: string }[] {
  return header.split('; ').map((pair) => {
    const separator = pair.indexOf('=');
    return { name: pair.slice(0, separator), value: pair.slice(separator + 1), url: BASE };
  });
}

async function start(context: BrowserContext, load: 'goto' | 'reload'): Promise<Start> {
  const page = context.pages()[0] ?? (await context.newPage());
  const started = Date.now();
  if (load === 'goto') await page.goto(`${BASE}/#recorrido`);
  else await page.reload();
  await page.locator(FIRST_VIEW).first().waitFor({ timeout: 60_000 });
  const ms = Date.now() - started;
  const failed = page.locator(FAILED);
  const failure = (await failed.count()) > 0 ? await failed.getAttribute('data-failure') : null;
  return { failure, ms };
}

async function copySaved(context: BrowserContext): Promise<void> {
  const page = context.pages()[0];
  if (page === undefined) throw new Error('the context has no page');
  await page.waitForFunction('window.__copySaved.length > 0');
}

function summary(name: string, starts: readonly Start[]): string {
  const times = starts.map((item) => item.ms).sort((a, b) => a - b);
  const failures = starts.flatMap((item) => (item.failure === null ? [] : [item.failure]));
  const kinds = failures.length > 0 ? ` (${[...new Set(failures)].join(', ')})` : '';
  return `${name}: ${failures.length} errores${kinds}; primera vista en ${times[0]} ms la más rápida, ${times[Math.floor(times.length / 2)]} ms la mediana y ${times.at(-1)} ms la última`;
}

const account = await openAccount(BASE);
const browser = await chromium.launch();
try {
  const contexts = await Promise.all(
    Array.from({ length: CLASSROOM }, async () => {
      const context = await browser.newContext();
      await context.addCookies(cookiesOf(account.cookie));
      await context.addInitScript({ content: RECORD_SAVED_COPIES });
      await context.newPage();
      return context;
    }),
  );
  const cold = await Promise.all(contexts.map((context) => start(context, 'goto')));
  await Promise.all(contexts.map((context) => copySaved(context)));
  const warm = await Promise.all(contexts.map((context) => start(context, 'reload')));
  console.log(summary('Sin copia', cold));
  console.log(summary('Con copia', warm));
  assert.equal(
    cold.filter((item) => item.failure !== null).length,
    0,
    'algún arranque sin copia vio la vista de error',
  );
  assert.equal(
    warm.filter((item) => item.failure !== null).length,
    0,
    'algún arranque con copia vio la vista de error',
  );
} finally {
  await browser.close();
  account.close();
}
