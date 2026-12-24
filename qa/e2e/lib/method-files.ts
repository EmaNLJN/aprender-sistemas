import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Download } from '@playwright/test';

const root = resolve(import.meta.dirname, '../../..');
const TEN_MEGABYTES = 10 * 1024 * 1024;
export const E2E_PASSWORD = 'una-contraseña-de-prueba-larga';

export interface FilePayload {
  name: string;
  mimeType: string;
  buffer: Buffer;
}

export const FROZEN_EXPORTS = {
  master2a278ad: resolve(root, 'qa/fixtures/progress-master-2a278ad-export.json'),
  d0e1b49: resolve(root, 'qa/fixtures/progress-d0e1b49-export.json'),
} as const;

export async function downloadedText(download: Download): Promise<string> {
  return readFile(await download.path(), 'utf8');
}

function jsonFile(name: string, text: string | Buffer): FilePayload {
  return { name, mimeType: 'application/json', buffer: Buffer.from(text) };
}

export function brokenJsonFile(): FilePayload {
  return jsonFile('roto.json', '{"version": 1, ');
}

export function oversizedFile(): FilePayload {
  return jsonFile('enorme.json', Buffer.alloc(TEN_MEGABYTES + 1, 0x20));
}

export function version2File(): FilePayload {
  return jsonFile('version-2.json', JSON.stringify({ version: 2 }));
}

export function routeFile(route: Record<string, unknown>): FilePayload {
  return jsonFile('copia.json', JSON.stringify(route));
}
