import type { ContentFetch, ContentResponse } from './api-content-source';

export interface FetchCall {
  readonly path: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly credentials: RequestCredentials | undefined;
  readonly cache: RequestCache | undefined;
  readonly signal: AbortSignal | undefined;
}

export type FakeAnswer =
  | {
      readonly status: number;
      readonly body?: string;
      readonly headers?: Readonly<Record<string, string>>;
    }
  | 'network-error'
  | 'hang';

export interface FakeContentApi {
  readonly fetch: ContentFetch;
  readonly calls: FetchCall[];
}

const NULL_BODY_STATUS = 304;

function abortError(): DOMException {
  return new DOMException('The operation was aborted.', 'AbortError');
}

export function createFakeContentApi(
  answer: (call: FetchCall, count: number) => FakeAnswer,
): FakeContentApi {
  const calls: FetchCall[] = [];
  const counts = new Map<string, number>();
  return {
    calls,
    async fetch(input, init) {
      const call: FetchCall = {
        path: input,
        headers: { ...(init.headers as Record<string, string>) },
        credentials: init.credentials,
        cache: init.cache,
        signal: init.signal ?? undefined,
      };
      calls.push(call);
      if (call.signal?.aborted === true) throw abortError();
      const count = (counts.get(input) ?? 0) + 1;
      counts.set(input, count);
      const reply = answer(call, count);
      if (reply === 'network-error') throw new TypeError('Failed to fetch');
      if (reply === 'hang') {
        return new Promise<ContentResponse>((_resolve, reject) => {
          call.signal?.addEventListener('abort', () => reject(abortError()));
        });
      }
      const body = reply.status === NULL_BODY_STATUS ? null : (reply.body ?? '');
      return new Response(body, { status: reply.status, headers: reply.headers });
    },
  };
}
