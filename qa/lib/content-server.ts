import { contentVersion, curriculumDocument, curriculumMeta } from './content-document.ts';

export const SESSION_PATH = '/api/session';

// The 17 resources of C2 (spec 016, «Key Entities»), in the order of the portions.
export const PORTION_PATHS: Readonly<Record<string, string>> = {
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
};

export const PORTION_URLS: readonly string[] = Object.values(PORTION_PATHS);

export type ContentBehavior =
  | { kind: 'serve' }
  | { kind: 'reject' }
  | { kind: 'status'; status: number; retryAfter?: string }
  | { kind: 'text'; body: string }
  | { kind: 'document'; document: unknown }
  | { kind: 'version'; version: string }
  | { kind: 'hang' };

export type SessionBehavior =
  | { kind: 'account' }
  | { kind: 'signed-out' }
  | { kind: 'no-content' }
  | { kind: 'reject' }
  | { kind: 'hang' };

export interface ContentServerOptions {
  readonly session?: readonly SessionBehavior[];
  readonly portions?: readonly ContentBehavior[];
  readonly only?: { readonly name: string; readonly behaviors: readonly ContentBehavior[] };
}

export interface FakeResponse {
  ok: boolean;
  status: number;
  headers: Headers;
  text(): Promise<string>;
  json(): Promise<unknown>;
}

export interface FetchInit {
  signal?: AbortSignal;
  method?: string;
  headers?: Record<string, string>;
}

export interface ContentServer {
  fetch: (url: string, init?: FetchInit) => Promise<FakeResponse>;
  requests: string[];
  sessionRequests: string[];
  apiRequests: string[];
  order: string[];
}

const ACCOUNT = {
  id: 41,
  name: 'Ana Pérez',
  email: 'ana@x.com',
  role: 'student',
  privacyAccepted: true,
};
const FEATURES = { passwordReset: false, registration: false };
const PATH_PORTIONS = new Map(Object.entries(PORTION_PATHS).map(([name, path]) => [path, name]));

function respond(status: number, body: string, headers: Record<string, string> = {}): FakeResponse {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(headers),
    text: async () => body,
    json: async () => JSON.parse(body) as unknown,
  };
}

const JSON_HEADERS = { 'Content-Type': 'application/json' };

function jsonResponse(status: number, body: unknown): FakeResponse {
  return respond(status, JSON.stringify(body), JSON_HEADERS);
}

const PROGRESS_API: Readonly<Record<string, () => FakeResponse>> = {
  'POST /api/auth/confirm-password': () => jsonResponse(201, {}),
  'GET /api/progress': () =>
    jsonResponse(200, { userId: ACCOUNT.id, epoch: 1, revision: 0, resetAt: null }),
  'POST /api/progress/reset': () => jsonResponse(200, { epoch: 2, revision: 1 }),
};

function hangUntilAborted(init: FetchInit | undefined): Promise<FakeResponse> {
  return new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
  });
}

function portionOf(document: unknown, name: string): unknown {
  const [group = '', slice] = name.split('.');
  const value = (document as Record<string, unknown> | null)?.[group];
  if (slice === undefined) return value;
  return (value as Record<string, unknown> | null | undefined)?.[slice];
}

function etagOf(name: string): string {
  return `"${(curriculumMeta().portions[name] ?? '').slice(0, 32)}"`;
}

function pick<T>(behaviors: readonly T[] | undefined, count: number, fallback: T): T {
  if (behaviors === undefined || behaviors.length === 0) return fallback;
  return behaviors[Math.min(count, behaviors.length - 1)] ?? fallback;
}

function sessionResponse(
  behavior: SessionBehavior,
  init: FetchInit | undefined,
): Promise<FakeResponse> {
  if (behavior.kind === 'reject') return Promise.reject(new TypeError('fetch failed'));
  if (behavior.kind === 'hang') return hangUntilAborted(init);
  const body = {
    user: behavior.kind === 'signed-out' ? null : ACCOUNT,
    features: FEATURES,
    contentVersion: behavior.kind === 'no-content' ? null : contentVersion(),
    catalogs: [],
  };
  return Promise.resolve(
    respond(200, JSON.stringify(body), {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    }),
  );
}

function servedPortion(
  name: string,
  data: unknown,
  version: string,
  init: FetchInit | undefined,
): FakeResponse {
  const etag = etagOf(name);
  const headers = { ETag: etag, 'Content-Version': version, 'Cache-Control': 'private, no-cache' };
  if (init?.headers?.['If-None-Match'] === etag) return respond(304, '', headers);
  return respond(200, JSON.stringify(data), { ...headers, 'Content-Type': 'application/json' });
}

export function createContentServer(
  options: ContentServerOptions | ContentBehavior[] = {},
): ContentServer {
  const settings: ContentServerOptions = Array.isArray(options) ? { portions: options } : options;
  const document = curriculumDocument<unknown>();
  const requests: string[] = [];
  const sessionRequests: string[] = [];
  const apiRequests: string[] = [];
  const order: string[] = [];
  const counts = new Map<string, number>();

  function portionResponse(
    name: string,
    behavior: ContentBehavior,
    init: FetchInit | undefined,
  ): Promise<FakeResponse> {
    switch (behavior.kind) {
      case 'serve':
        return Promise.resolve(
          servedPortion(name, portionOf(document, name), contentVersion(), init),
        );
      case 'version':
        return Promise.resolve(
          servedPortion(name, portionOf(document, name), behavior.version, init),
        );
      case 'document': {
        const data = portionOf(behavior.document, name);
        if (data === undefined) return Promise.resolve(respond(404, 'not found'));
        return Promise.resolve(servedPortion(name, data, contentVersion(), init));
      }
      case 'reject':
        return Promise.reject(new TypeError('fetch failed'));
      case 'status': {
        const headers: Record<string, string> =
          behavior.retryAfter === undefined ? {} : { 'Retry-After': behavior.retryAfter };
        return Promise.resolve(respond(behavior.status, 'error', headers));
      }
      case 'text':
        return Promise.resolve(
          respond(200, behavior.body, { ETag: etagOf(name), 'Content-Version': contentVersion() }),
        );
      case 'hang':
        return hangUntilAborted(init);
    }
  }

  function behaviorFor(name: string, count: number): ContentBehavior {
    const serve: ContentBehavior = { kind: 'serve' };
    if (settings.only !== undefined)
      return settings.only.name === name ? pick(settings.only.behaviors, count, serve) : serve;
    return pick(settings.portions, count, serve);
  }

  return {
    requests,
    sessionRequests,
    apiRequests,
    order,
    fetch(url, init) {
      const route = `${init?.method ?? 'GET'} ${url}`;
      const answer = PROGRESS_API[route];
      if (answer !== undefined) {
        apiRequests.push(route);
        return Promise.resolve(answer());
      }
      order.push(url);
      const count = counts.get(url) ?? 0;
      counts.set(url, count + 1);
      if (url === SESSION_PATH) {
        sessionRequests.push(url);
        return sessionResponse(pick(settings.session, count, { kind: 'account' }), init);
      }
      requests.push(url);
      const name = PATH_PORTIONS.get(url);
      if (name === undefined) return Promise.resolve(respond(404, 'not found'));
      return portionResponse(name, behaviorFor(name, count), init);
    },
  };
}
