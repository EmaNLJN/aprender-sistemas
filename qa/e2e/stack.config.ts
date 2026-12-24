import { resolve } from 'node:path';
import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.STACK_BASE_URL;
if (baseURL === undefined) {
  throw new Error('Falta STACK_BASE_URL: el recorrido corre contra un stack levantado.');
}

export default defineConfig({
  testDir: resolve(import.meta.dirname, 'stack'),
  outputDir: resolve(import.meta.dirname, '../../test-results/stack'),
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 180_000,
  reporter: 'list',
  use: {
    baseURL,
    locale: 'es-AR',
    timezoneId: 'America/Argentina/Buenos_Aires',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
