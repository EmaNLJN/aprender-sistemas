import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// The 17 resources of C2 (spec 016, «Key Entities») and the two of Essentials.
export const PORTION_PATHS = {
  'lab.rust': '/api/exercises?catalog=lab&language=rust',
  'lab.go': '/api/exercises?catalog=lab&language=go',
  'quests.rust': '/api/exercises?catalog=quests&language=rust',
  'quests.go': '/api/exercises?catalog=quests&language=go',
  'cores.lowlevel': '/api/exercises?catalog=cores&domain=lowlevel',
  'cores.infra': '/api/exercises?catalog=cores&domain=infra',
  'cores.play': '/api/exercises?catalog=cores&domain=play',
  'cores.pc': '/api/exercises?catalog=cores&domain=pc',
  'campaign.rust': '/api/worlds?language=rust',
  'campaign.go': '/api/worlds?language=go',
  'workshops.lowlevel': '/api/workshops?domain=lowlevel',
  'workshops.infra': '/api/workshops?domain=infra',
  'workshops.play': '/api/workshops?domain=play',
  'workshops.pc': '/api/workshops?domain=pc',
  'atlas.rust': '/api/atlas?language=rust',
  'atlas.go': '/api/atlas?language=go',
  guide: '/api/guide',
  'essentials.rust': '/api/exercises?catalog=essentials&language=rust',
  'essentials.go': '/api/exercises?catalog=essentials&language=go',
} as const;

export type PortionName = keyof typeof PORTION_PATHS;
export const PORTION_NAMES = Object.keys(PORTION_PATHS) as PortionName[];

const buildDirectory = resolve(import.meta.dirname, '../../../build');
const curriculum = JSON.parse(
  readFileSync(resolve(buildDirectory, 'curriculum.json'), 'utf8'),
) as Record<string, unknown>;
const meta = JSON.parse(readFileSync(resolve(buildDirectory, 'curriculum.meta.json'), 'utf8')) as {
  documentHash: string;
  portions: Record<string, string>;
};

export const CONTENT_VERSION = meta.documentHash.slice(0, 32);

export function portionData(name: PortionName): unknown {
  const [group = '', slice] = name.split('.');
  const value = curriculum[group];
  return slice === undefined ? value : (value as Record<string, unknown>)[slice];
}

export function portionBody(name: PortionName): string {
  return JSON.stringify(portionData(name));
}

export function portionEtag(name: PortionName): string {
  return `"${(meta.portions[name] ?? '').slice(0, 32)}"`;
}

export function portionHeaders(
  name: PortionName,
  version: string = CONTENT_VERSION,
): Record<string, string> {
  return {
    ETag: portionEtag(name),
    'Content-Version': version,
    'Cache-Control': 'private, no-cache',
  };
}

export function isPortion(name: PortionName): (url: URL) => boolean {
  return (url) => `${url.pathname}${url.search}` === PORTION_PATHS[name];
}

export function isSession(url: URL): boolean {
  return url.pathname === '/api/session';
}
