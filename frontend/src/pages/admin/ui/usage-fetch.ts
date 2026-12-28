import type { FetchLike } from '../../../shared/api/http';
import type { FakeReply } from '../../../shared/api/http/fake-fetch';

export type RoutedReply = FakeReply | Promise<FakeReply>;

export interface RoutedCall {
  readonly path: string;
  readonly query: Readonly<Record<string, string>>;
  readonly signal: AbortSignal | undefined;
}

export interface RoutedFetch {
  readonly fetch: FetchLike;
  readonly calls: RoutedCall[];
  callsTo(path: string): RoutedCall[];
}

export interface Deferred<T> {
  readonly promise: Promise<T>;
  resolve(value: T): void;
}

export function deferred<T>(): Deferred<T> {
  let settle: (value: T) => void = () => undefined;
  const promise = new Promise<T>((resolve) => {
    settle = resolve;
  });
  return { promise, resolve: (value) => settle(value) };
}

function responseOf(reply: FakeReply): Response {
  const body = reply.json === undefined ? (reply.text ?? '') : JSON.stringify(reply.json);
  return new Response(body, { status: reply.status, headers: reply.headers });
}

export function routeFetch(routes: Readonly<Record<string, readonly RoutedReply[]>>): RoutedFetch {
  const calls: RoutedCall[] = [];
  const served = new Map<string, number>();
  const fetch: FetchLike = async (input, init) => {
    const url = new URL(input, 'http://taller');
    calls.push({
      path: url.pathname,
      query: Object.fromEntries(url.searchParams),
      signal: init.signal ?? undefined,
    });
    const replies = routes[url.pathname] ?? [];
    const index = served.get(url.pathname) ?? 0;
    served.set(url.pathname, index + 1);
    const reply = replies[Math.min(index, replies.length - 1)];
    if (reply === undefined) throw new Error(`routeFetch has no reply for ${url.pathname}`);
    const settled = await reply;
    if (init.signal?.aborted) throw new DOMException('The request was aborted.', 'AbortError');
    return responseOf(settled);
  };
  return { fetch, calls, callsTo: (path) => calls.filter((call) => call.path === path) };
}
