import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, type BrowserContext, type Page, type Request, type Route } from '@playwright/test';
import {
  EMPTY_AREAS,
  INVITATION,
  STUDENT,
  errorBody,
  type PublishedAccount,
} from '../lib/api-contract';
import {
  CONTENT_VERSION,
  PORTION_NAMES,
  PORTION_PATHS,
  portionBody,
  portionEtag,
  portionHeaders,
  type PortionName,
} from '../lib/content-portions';

export type ApiRoute = `${'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'} /api/${string}`;

export interface ApiCall {
  method: string;
  path: string;
  search: string;
  ifNoneMatch: string | undefined;
  xsrf: string | undefined;
  user: string | undefined;
  body: unknown;
}

export interface ApiReply {
  status: number;
  json?: unknown;
  body?: string;
  contentType?: string;
  headers?: Record<string, string>;
  abort?: boolean;
}

export type ApiHandler = (call: ApiCall) => ApiReply | Promise<ApiReply>;

const MODIFYING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const FEATURES = { passwordReset: false, registration: false };
const BUILD = resolve(import.meta.dirname, '../../../build');
const HARNESS_BODY = readFileSync(resolve(BUILD, 'harness.json'), 'utf8');
const HARNESS_ETAG = `"${(
  JSON.parse(readFileSync(resolve(BUILD, 'curriculum.meta.json'), 'utf8')) as {
    portions: { harness: string };
  }
).portions.harness.slice(0, 32)}"`;

function callOf(request: Request): ApiCall {
  const headers = request.headers();
  const url = new URL(request.url());
  const text = request.postData();
  return {
    method: request.method(),
    path: url.pathname,
    search: url.search,
    ifNoneMatch: headers['if-none-match'],
    xsrf: headers['x-xsrf-token'],
    user: headers['x-taller-user'],
    body: text ? (JSON.parse(text) as unknown) : undefined,
  };
}

interface SyncEnvelope {
  epoch: number;
  sentAt: string;
  knownRevision?: number;
  operations?: { id: string }[];
}

function nameOf(body: unknown): string {
  const name = (body as { name?: unknown } | undefined)?.name;
  return typeof name === 'string' ? name : '';
}

export class ApiDouble {
  account: PublishedAccount | null;
  signInAccount: PublishedAccount = STUDENT;
  contentVersion: string = CONTENT_VERSION;
  readonly calls: ApiCall[] = [];
  private readonly unhandled: string[] = [];
  private readonly handlers = new Map<ApiRoute, ApiHandler>();
  private readonly queued = new Map<ApiRoute, ApiReply[]>();
  private xsrfGeneration = 1;

  private constructor(
    private readonly context: BrowserContext,
    private readonly origin: string,
    account: PublishedAccount | null,
  ) {
    this.account = account;
    this.installDefaults();
  }

  static async install(
    page: Page,
    context: BrowserContext,
    baseURL: string,
    account: PublishedAccount | null,
  ): Promise<ApiDouble> {
    const api = new ApiDouble(context, new URL(baseURL).origin, account);
    await api.setXsrfCookie();
    await api.serve(page);
    return api;
  }

  async serve(page: Page): Promise<void> {
    await page.route('**/api/**', (route) => this.handle(route));
  }

  xsrfValue(): string {
    return `e2e-xsrf-${this.xsrfGeneration}=`;
  }

  on(route: ApiRoute, handler: ApiHandler): void {
    this.handlers.set(route, handler);
  }

  reply(route: ApiRoute, ...replies: ApiReply[]): void {
    this.queued.set(route, [...replies]);
  }

  callsTo(route: ApiRoute): ApiCall[] {
    const [method, target = ''] = route.split(' ');
    return this.calls.filter(
      (call) =>
        call.method === method &&
        (target.includes('?') ? `${call.path}${call.search}` === target : call.path === target),
    );
  }

  assertAllHandled(): void {
    expect(this.unhandled, 'Pedidos a /api sin respuesta en el doble de la API').toEqual([]);
  }

  private async setXsrfCookie(): Promise<void> {
    await this.context.addCookies([
      { name: 'XSRF-TOKEN', value: encodeURIComponent(this.xsrfValue()), url: this.origin },
    ]);
  }

  async rotateXsrf(): Promise<void> {
    this.xsrfGeneration += 1;
    await this.setXsrfCookie();
  }

  private async handle(route: Route): Promise<void> {
    const call = callOf(route.request());
    this.calls.push(call);
    const reply = await this.replyTo(call);
    if (reply.abort === true) {
      await route.abort();
      return;
    }
    await route.fulfill({
      status: reply.status,
      headers: reply.headers,
      contentType: reply.contentType ?? (reply.json === undefined ? undefined : 'application/json'),
      body: reply.json === undefined ? reply.body : JSON.stringify(reply.json),
    });
  }

  private routeFor(call: ApiCall): ApiRoute | null {
    const exact = `${call.method} ${call.path}${call.search}` as ApiRoute;
    const general = `${call.method} ${call.path}` as ApiRoute;
    for (const route of [exact, general]) {
      if ((this.queued.get(route)?.length ?? 0) > 0 || this.handlers.has(route)) return route;
    }
    return null;
  }

  private async replyTo(call: ApiCall): Promise<ApiReply> {
    const route = this.routeFor(call);
    if (route === null) {
      this.unhandled.push(`${call.method} ${call.path}${call.search}`);
      return { status: 404, json: errorBody('not_found') };
    }
    if (MODIFYING.has(call.method) && call.xsrf !== this.xsrfValue()) {
      return { status: 419, json: errorBody('csrf_token_mismatch') };
    }
    return this.queued.get(route)?.shift() ?? this.handlers.get(route)!(call);
  }

  private portionReply(name: PortionName, call: ApiCall): ApiReply {
    const headers = portionHeaders(name, this.contentVersion);
    if (call.ifNoneMatch === portionEtag(name)) return { status: 304, headers };
    return { status: 200, headers, body: portionBody(name), contentType: 'application/json' };
  }

  private harnessReply(call: ApiCall): ApiReply {
    const headers = {
      ETag: HARNESS_ETAG,
      'Content-Version': this.contentVersion,
      'Cache-Control': 'private, no-cache',
    };
    if (call.ifNoneMatch === HARNESS_ETAG) return { status: 304, headers };
    return { status: 200, headers, body: HARNESS_BODY, contentType: 'application/json' };
  }

  // The account is always up to date: every operation applies, nothing comes back, and the server
  // clock is the one of the page (F13, «Lo que F13 supone de D1c»).
  private upToDateSync(call: ApiCall): ApiReply {
    const envelope = call.body as SyncEnvelope;
    const operations = envelope.operations ?? [];
    return {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
      json: {
        epoch: envelope.epoch,
        revision: (envelope.knownRevision ?? 0) + (operations.length > 0 ? 1 : 0),
        serverTime: envelope.sentAt,
        contentVersion: this.contentVersion,
        results: operations.map((operation) => ({ id: operation.id, status: 'applied' })),
        changes: { full: false, ...EMPTY_AREAS },
      },
    };
  }

  private installDefaults(): void {
    this.on('GET /api/session', () => ({
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
      json: {
        user: this.account,
        features: FEATURES,
        contentVersion: this.contentVersion,
        catalogs: [],
      },
    }));
    this.on('POST /api/auth/login', async () => {
      this.account = this.signInAccount;
      await this.rotateXsrf();
      return { status: 200, json: { data: this.signInAccount } };
    });
    this.on('POST /api/auth/logout', async () => {
      this.account = null;
      await this.rotateXsrf();
      return { status: 204 };
    });
    this.on('POST /api/auth/invitations/lookup', () => ({
      status: 200,
      json: { email: INVITATION.email, role: INVITATION.role, expiresAt: INVITATION.expiresAt },
    }));
    this.on('POST /api/auth/invitations/accept', async (call) => {
      const created: PublishedAccount = {
        id: 77,
        name: nameOf(call.body),
        email: INVITATION.email,
        role: 'student',
        privacyAccepted: true,
      };
      this.account = created;
      await this.rotateXsrf();
      return { status: 201, json: { data: created } };
    });
    this.on('POST /api/auth/reset-password', () => ({ status: 200, json: {} }));
    this.on('POST /api/me/privacy', () => {
      if (this.account !== null) this.account = { ...this.account, privacyAccepted: true };
      return { status: 204 };
    });
    for (const name of PORTION_NAMES) {
      this.on(`GET ${PORTION_PATHS[name]}`, (call) => this.portionReply(name, call));
    }
    this.on('GET /api/harness', (call) => this.harnessReply(call));
    this.on('POST /api/auth/confirm-password', () => ({ status: 201, json: {} }));
    this.on('GET /api/progress', () => ({
      status: 200,
      headers: { 'Cache-Control': 'private, no-store' },
      json: {
        userId: this.account?.id ?? null,
        epoch: 1,
        revision: 0,
        resetAt: null,
        contentVersion: this.contentVersion,
        serverTime: '2026-03-04T05:06:07.000Z',
        full: true,
        ...EMPTY_AREAS,
      },
    }));
    this.on('POST /api/sync', (call) => this.upToDateSync(call));
    this.on('POST /api/progress/reset', () => ({ status: 200, json: { epoch: 2, revision: 1 } }));
  }
}
