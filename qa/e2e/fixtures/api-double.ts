import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, type BrowserContext, type Page, type Request, type Route } from '@playwright/test';
import { INVITATION, STUDENT, errorBody, type PublishedAccount } from '../lib/api-contract';
import {
  CONTENT_VERSION,
  PORTION_NAMES,
  PORTION_PATHS,
  portionBody,
  portionEtag,
  portionHeaders,
  type PortionName,
} from '../lib/content-portions';
import { AccountProgress, type SentBatch } from './account-progress';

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

export interface SessionFeatures {
  passwordReset: boolean;
  registration: boolean;
}

export type ApiHandler = (call: ApiCall) => ApiReply | Promise<ApiReply>;

const MODIFYING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const SERVER_TIME = '2026-03-04T05:06:07.000Z';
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

function nameOf(body: unknown): string {
  const name = (body as { name?: unknown } | undefined)?.name;
  return typeof name === 'string' ? name : '';
}

export class ApiDouble {
  account: PublishedAccount | null;
  signInAccount: PublishedAccount = STUDENT;
  features: SessionFeatures = { passwordReset: false, registration: false };
  contentVersion: string = CONTENT_VERSION;
  readonly calls: ApiCall[] = [];
  private readonly unhandled: string[] = [];
  private readonly handlers = new Map<ApiRoute, ApiHandler>();
  private readonly queued = new Map<ApiRoute, ApiReply[]>();
  private readonly progress = new Map<number, AccountProgress>();
  private readonly devices: BrowserContext[];
  private xsrfGeneration = 1;

  private constructor(
    context: BrowserContext,
    private readonly origin: string,
    account: PublishedAccount | null,
  ) {
    this.account = account;
    this.devices = [context];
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
    const cookie = {
      name: 'XSRF-TOKEN',
      value: encodeURIComponent(this.xsrfValue()),
      url: this.origin,
    };
    for (const device of this.devices) await device.addCookies([cookie]);
  }

  // Another browser signed in to the same account: it talks to the same server.
  async addDevice(context: BrowserContext): Promise<void> {
    this.devices.push(context);
    await this.setXsrfCookie();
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

  progressOf(userId: number): AccountProgress {
    const progress = this.progress.get(userId) ?? new AccountProgress();
    this.progress.set(userId, progress);
    return progress;
  }

  // The routes of the progress act on the account of the session, like the server.
  private onProgress(
    route: ApiRoute,
    answer: (progress: AccountProgress, userId: number, call: ApiCall) => ApiReply,
  ): void {
    this.on(route, (call) => {
      if (this.account === null) return { status: 401, json: errorBody('unauthenticated') };
      const { id } = this.account;
      if (call.user !== undefined && call.user !== String(id))
        return { status: 409, json: errorBody('account_mismatch') };
      return answer(this.progressOf(id), id, call);
    });
  }

  private installDefaults(): void {
    this.on('GET /api/session', () => ({
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
      json: {
        user: this.account,
        features: this.features,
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
    this.onProgress('GET /api/progress', (progress, userId) => ({
      status: 200,
      headers: { 'Cache-Control': 'private, no-store' },
      json: progress.photo(userId, this.contentVersion, SERVER_TIME),
    }));
    this.onProgress('POST /api/sync', (progress, _userId, call) => ({
      headers: { 'Cache-Control': 'no-store' },
      ...progress.sync(call.body as SentBatch, this.contentVersion),
    }));
    this.onProgress('POST /api/progress/reset', (progress, _userId, call) =>
      progress.reset((call.body as { epoch: number }).epoch, SERVER_TIME),
    );
  }
}
